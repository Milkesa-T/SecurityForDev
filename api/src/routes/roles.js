const express = require('express');
const { Role, ALL_PERMISSIONS } = require('../models/Role');
const User = require('../models/User');
const { isEnabled } = require('../config/securitySwitches');
const { requirePermission } = require('../middleware/auth');
const { csrfProtection } = require('../middleware/csrf');
const { logSecurityEvent } = require('../utils/logger');

const router = express.Router();

// Expose permission catalog in vulnerable mode (Scenario 7: permission lists visible in frontend bundle / API)
router.get('/roles/permissions', (req, res) => {
  if (!isEnabled('SECURE_ROLES')) {
    // VULNERABLE (A01, A08): Exposes full permission matrix publicly.
    return res.json({ permissions: ALL_PERMISSIONS });
  }
  if (!req.user || !req.permissions.includes('roles:manage')) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  return res.json({ permissions: ALL_PERMISSIONS });
});

router.get('/roles', requirePermission('roles:manage'), async (req, res, next) => {
  try {
    const roles = await Role.find().sort({ name: 1 });
    return res.json(roles);
  } catch (err) {
    return next(err);
  }
});

router.post('/roles', requirePermission('roles:manage'), csrfProtection, async (req, res, next) => {
  try {
    const { name, description, permissions, branchId } = req.body;
    const requestedPerms = Array.isArray(permissions) ? permissions : [];

    if (isEnabled('SECURE_ROLES')) {
      // Cannot grant permissions you do not hold
      const unauthorized = requestedPerms.filter((p) => !req.permissions.includes(p));
      if (unauthorized.length > 0) {
        return res.status(403).json({ error: `Cannot grant permissions you do not hold: ${unauthorized.join(', ')}` });
      }
    }

    const role = await Role.create({
      name: String(name),
      description: String(description || ''),
      permissions: requestedPerms,
      branchId: String(branchId || req.user?.branchId || 'addis-main'),
    });

    logSecurityEvent('ROLE_CREATED', {
      actor: req.user?.username,
      roleName: role.name,
      permissions: role.permissions,
    });

    return res.status(201).json(role);
  } catch (err) {
    return next(err);
  }
});

router.put('/roles/:id', requirePermission('roles:manage'), csrfProtection, async (req, res, next) => {
  try {
    const targetRole = await Role.findById(req.params.id);
    if (!targetRole) return res.status(404).json({ error: 'Role not found' });

    const { permissions, description } = req.body;
    const nextPerms = Array.isArray(permissions) ? permissions : targetRole.permissions;

    if (isEnabled('SECURE_ROLES')) {
      // Cannot edit your own role
      if (req.user?.roleId && targetRole._id.toString() === req.user.roleId) {
        return res.status(403).json({ error: 'You cannot edit your own role' });
      }
      // Cannot grant permissions you do not hold
      const unauthorized = nextPerms.filter((p) => !req.permissions.includes(p));
      if (unauthorized.length > 0) {
        return res.status(403).json({ error: `Cannot grant permissions you do not hold: ${unauthorized.join(', ')}` });
      }
      // Protect the last system admin role from losing roles:manage
      if (targetRole.isSystemAdmin && !nextPerms.includes('roles:manage')) {
        return res.status(400).json({ error: 'Cannot remove roles:manage from the system admin role' });
      }
    }

    targetRole.permissions = nextPerms;
    if (description !== undefined) targetRole.description = String(description);
    await targetRole.save();

    logSecurityEvent('ROLE_CHANGED', {
      actor: req.user?.username,
      roleName: targetRole.name,
      permissions: targetRole.permissions,
    });

    return res.json(targetRole);
  } catch (err) {
    return next(err);
  }
});

router.delete('/roles/:id', requirePermission('roles:manage'), csrfProtection, async (req, res, next) => {
  try {
    const targetRole = await Role.findById(req.params.id);
    if (!targetRole) return res.status(404).json({ error: 'Role not found' });

    if (isEnabled('SECURE_ROLES')) {
      if (targetRole.isSystemAdmin) {
        return res.status(400).json({ error: 'Cannot delete the system admin role' });
      }
      if (req.user?.roleId && targetRole._id.toString() === req.user.roleId) {
        return res.status(403).json({ error: 'Cannot delete your own role' });
      }
    }

    await Role.findByIdAndDelete(req.params.id);
    logSecurityEvent('ROLE_DELETED', { actor: req.user?.username, roleName: targetRole.name });
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

router.get('/users', requirePermission('users:manage'), async (req, res, next) => {
  try {
    const users = await User.find().select('-password -passwordHash -totpSecret').populate('roleId');
    return res.json(users);
  } catch (err) {
    return next(err);
  }
});

router.patch('/users/:id/role', requirePermission('users:manage'), csrfProtection, async (req, res, next) => {
  try {
    const { roleId } = req.body;
    const newRole = await Role.findById(roleId);
    if (!newRole) return res.status(404).json({ error: 'Role not found' });

    const targetUser = await User.findById(req.params.id).populate('roleId');
    if (!targetUser) return res.status(404).json({ error: 'User not found' });

    if (isEnabled('SECURE_ROLES')) {
      // Protect the last admin user
      if (targetUser.roleId?.isSystemAdmin && !newRole.isSystemAdmin) {
        const adminRole = await Role.findOne({ isSystemAdmin: true });
        const adminCount = adminRole ? await User.countDocuments({ roleId: adminRole._id }) : 0;
        if (adminCount <= 1) {
          return res.status(400).json({ error: 'Cannot demote the last admin user' });
        }
      }
    }

    const oldRole = targetUser.role;
    targetUser.role = newRole.name;
    targetUser.roleId = newRole._id;
    await targetUser.save();

    logSecurityEvent('USER_ROLE_CHANGED', {
      actor: req.user?.username,
      targetUsername: targetUser.username,
      oldRole,
      newRole: newRole.name,
    });

    return res.json({ ok: true, username: targetUser.username, role: newRole.name });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
