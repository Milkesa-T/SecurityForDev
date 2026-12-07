const express = require('express');
const bcrypt = require('bcryptjs');
const { authenticator } = require('otplib');
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const User = require('../models/User');
const { Role } = require('../models/Role');
const Session = require('../models/Session');
const { isEnabled } = require('../config/securitySwitches');
const { getCookieOptions, generateSid, generateCsrfToken, requireStaff } = require('../middleware/auth');
const { logSecurityEvent } = require('../utils/logger');

const router = express.Router();

const loginRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `${req.ip}:${String(req.body?.username || 'anon')}`,
  skip: () => !isEnabled('SECURE_AUTH'),
  handler: (req, res) => {
    logSecurityEvent('RATE_LIMIT_HIT', {
      severity: 'WARN',
      ip: req.ip,
      path: req.originalUrl,
    });
    res.status(429).json({ error: 'Too many login attempts. Please wait 1 minute.' });
  },
});

const loginSchema = z.object({
  username: z.string().min(1).max(64),
  password: z.string().min(1).max(128),
  totpCode: z.string().optional(),
});

const strongPasswordSchema = z
  .string()
  .min(10, 'Password must be at least 10 characters')
  .regex(/[A-Z]/, 'Password must contain an uppercase letter')
  .regex(/[a-z]/, 'Password must contain a lowercase letter')
  .regex(/[0-9!@#$%^&*]/, 'Password must contain a number or symbol');

router.post('/login', loginRateLimiter, async (req, res, next) => {
  try {
    const { username, password, totpCode } = req.body;

    // Log raw attempt in vulnerable logging mode (Scenario 12)
    logSecurityEvent('AUTH_ATTEMPT_RAW', { username, password });

    let user;
    if (!isEnabled('SECURE_NOSQL')) {
      // VULNERABLE (A05): Passes req.body fields directly into Mongoose query (NoSQL injection: {"$ne": null}).
      user = await User.findOne({ username, password });
      if (!user) {
        if (!isEnabled('SECURE_AUTH')) {
          // VULNERABLE (A07): Enumerates whether username exists vs wrong password.
          const exists = await User.findOne({ username });
          if (!exists) {
            return res.status(401).json({ error: 'User not found' });
          }
          return res.status(401).json({ error: 'Incorrect password' });
        }
        return res.status(401).json({ error: 'Invalid username or password' });
      }
    } else {
      // SECURE (A05): Validate input types with Zod and verify password with bcrypt.
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Invalid login payload format' });
      }
      user = await User.findOne({ username: parsed.data.username });
      const passwordOk = user ? await bcrypt.compare(parsed.data.password, user.passwordHash) : false;

      if (!user || !passwordOk) {
        logSecurityEvent('AUTH_FAILURE', {
          severity: 'WARN',
          username: parsed.data.username,
          ip: req.ip,
        });
        return res.status(401).json({ error: 'Invalid username or password' });
      }
    }

    // Optional TOTP MFA check when SECURE_AUTH is enabled and user has MFA enrolled
    if (isEnabled('SECURE_AUTH') && user.totpEnabled && user.totpSecret) {
      if (!totpCode || !authenticator.check(String(totpCode), user.totpSecret)) {
        return res.status(401).json({ error: 'MFA code required or invalid', mfaRequired: true });
      }
    }

    // Session handling (Scenario 2: A07)
    let sid;
    if (!isEnabled('SECURE_SESSION')) {
      // VULNERABLE (A07): Reuses attacker-supplied session ID (Session Fixation) if present.
      sid = req.cookies?.sid || req.query?.sid || generateSid();
    } else {
      // SECURE (A07): Always rotate session ID on login and revoke any prior session.
      if (req.cookies?.sid) {
        await Session.updateOne({ sid: req.cookies.sid }, { $set: { revoked: true } });
      }
      sid = generateSid();
    }

    const csrfToken = generateCsrfToken();
    const expiresAt = new Date(
      Date.now() + (isEnabled('SECURE_SESSION') ? 30 * 60 * 1000 : 30 * 24 * 60 * 60 * 1000)
    );

    await Session.findOneAndUpdate(
      { sid },
      {
        sid,
        userId: user._id,
        username: user.username,
        role: user.role,
        branchId: user.branchId,
        csrfToken,
        revoked: false,
        expiresAt,
      },
      { upsert: true, new: true }
    );

    res.cookie('sid', sid, getCookieOptions());
    logSecurityEvent('AUTH_SUCCESS', {
      username: user.username,
      role: user.role,
      ip: req.ip,
    });

    const roleDoc = await Role.findById(user.roleId);
    return res.json({
      user: {
        id: user._id,
        username: user.username,
        displayName: user.displayName,
        role: roleDoc ? roleDoc.name : user.role,
        branchId: user.branchId,
        totpEnabled: user.totpEnabled,
      },
      csrfToken,
      // Flag revealed when NoSQL injection or brute force bypasses auth
      ...(user.username === 'admin' && req.body?.password && typeof req.body.password === 'object'
        ? { flag: 'FLAG{nosql_injection_auth_bypass}' }
        : {}),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/register', async (req, res, next) => {
  try {
    const { username, displayName, password, role } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password required' });
    }

    if (isEnabled('SECURE_AUTH')) {
      const pwCheck = strongPasswordSchema.safeParse(String(password));
      if (!pwCheck.success) {
        return res.status(400).json({ error: pwCheck.error.issues[0].message });
      }
    }

    const existing = await User.findOne({ username: String(username) });
    if (existing) {
      return res.status(409).json({ error: 'Username already exists' });
    }

    let assignedRoleName = 'waiter';
    if (!isEnabled('SECURE_ROLES')) {
      // VULNERABLE (A01, A08): Mass assignment allows caller to set role: "admin" on registration.
      if (role) {
        assignedRoleName = String(role);
      }
    }

    const roleDoc = (await Role.findOne({ name: assignedRoleName })) || (await Role.findOne({ name: 'waiter' }));
    const passwordHash = await bcrypt.hash(String(password), 10);

    const newUser = await User.create({
      username: String(username),
      displayName: String(displayName || username),
      password: String(password),
      passwordHash,
      role: roleDoc ? roleDoc.name : assignedRoleName,
      roleId: roleDoc ? roleDoc._id : undefined,
      branchId: 'addis-main',
    });

    logSecurityEvent('USER_REGISTERED', { username: newUser.username, role: newUser.role });

    return res.status(201).json({
      user: {
        id: newUser._id,
        username: newUser.username,
        displayName: newUser.displayName,
        role: newUser.role,
      },
      ...(newUser.role === 'admin' && !isEnabled('SECURE_ROLES')
        ? { flag: 'FLAG{mass_assignment_admin_role}' }
        : {}),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    const sid = req.cookies?.sid || req.query?.sid;
    if (isEnabled('SECURE_SESSION') && sid) {
      // SECURE (A07): Revoke session server-side so stolen cookie cannot be replayed.
      await Session.updateOne({ sid }, { $set: { revoked: true } });
      logSecurityEvent('SESSION_REVOKED', { username: req.user?.username });
    } else {
      // VULNERABLE (A07): Clears cookie in browser only; server-side session stays valid.
    }
    res.clearCookie('sid', { path: '/' });
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', (req, res) => {
  if (!req.user) {
    return res.json({ user: null, permissions: [], csrfToken: req.session?.csrfToken || null });
  }
  return res.json({
    user: req.user,
    permissions: req.permissions,
    csrfToken: req.session?.csrfToken || null,
  });
});

// Optional TOTP MFA setup for SECURE_AUTH
router.post('/auth/totp/setup', requireStaff, async (req, res, next) => {
  try {
    const secret = authenticator.generateSecret();
    await User.findByIdAndUpdate(req.user.id, { totpSecret: secret });
    const otpauth = authenticator.keyuri(req.user.username, 'TableTap', secret);
    return res.json({ secret, otpauth });
  } catch (err) {
    return next(err);
  }
});

router.post('/auth/totp/verify', requireStaff, async (req, res, next) => {
  try {
    const { code } = req.body;
    const user = await User.findById(req.user.id);
    if (!user?.totpSecret) {
      return res.status(400).json({ error: 'TOTP not initialized' });
    }
    if (!authenticator.check(String(code), user.totpSecret)) {
      return res.status(400).json({ error: 'Invalid TOTP code' });
    }
    user.totpEnabled = true;
    await user.save();
    return res.json({ ok: true, totpEnabled: true });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
