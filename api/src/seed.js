const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { Role, ALL_PERMISSIONS } = require('./models/Role');
const User = require('./models/User');
const Table = require('./models/Table');
const DiningSession = require('./models/DiningSession');
const MenuItem = require('./models/MenuItem');
const Order = require('./models/Order');
const Session = require('./models/Session');
const { getSqliteDb, seedSqliteData } = require('./db/sqlite');

const TABLE_SEEDS = [
  { tableNumber: 1, uuid: '11111111-1111-4111-8111-111111111101', label: 'Table 1 - Lalibela' },
  { tableNumber: 2, uuid: '22222222-2222-4222-8222-222222222202', label: 'Table 2 - Gondar' },
  { tableNumber: 3, uuid: '33333333-3333-4333-8333-333333333303', label: 'Table 3 - Axum' },
  { tableNumber: 4, uuid: '44444444-4444-4444-8444-444444444404', label: 'Table 4 - Bahir Dar' },
  { tableNumber: 5, uuid: '55555555-5555-4555-8555-555555555505', label: 'Table 5 - Harar' },
];

const MENU_SEEDS = [
  {
    name: 'Doro Wat',
    description: 'Slow-simmered spiced chicken stew with berbere, hard-boiled egg, and fresh injera.',
    price: 520,
    category: 'Main',
    dietaryTags: ['Spicy', 'Signature'],
    imageUrl: '',
    available: true,
  },
  {
    name: 'Kitfo',
    description: 'Minced lean beef seasoned with mitmita and niter kibbeh, served with house ayib.',
    price: 580,
    category: 'Main',
    dietaryTags: ['Spicy', 'Gluten-Free'],
    imageUrl: '',
    available: true,
  },
  {
    name: 'Beyaynetu Platter',
    description: 'Vibrant vegan combination of misir wat, kik alicha, gomen, and shiro on teff injera.',
    price: 460,
    category: 'Platter',
    dietaryTags: ['Vegan', 'Signature'],
    imageUrl: '',
    available: true,
  },
  {
    name: 'Tibs',
    description: 'Sautéed beef strips with caramelized onions, rosemary, and green chili.',
    price: 540,
    category: 'Main',
    dietaryTags: ['Gluten-Free'],
    imageUrl: '',
    available: true,
  },
  {
    name: 'Injera Basket',
    description: 'Freshly fermented 100% highland teff injera rolls.',
    price: 120,
    category: 'Main',
    dietaryTags: ['Vegan', 'Gluten-Free'],
    imageUrl: '',
    available: true,
  },
  {
    name: 'Tej (Honey Wine)',
    description: 'Traditional Ethiopian golden honey wine brewed with gesho.',
    price: 240,
    category: 'Drink',
    dietaryTags: ['Signature'],
    imageUrl: '',
    available: true,
  },
  {
    name: 'Ethiopian Coffee (Buna)',
    description: 'Freshly roasted Yirgacheffe coffee served in a traditional clay jebena.',
    price: 110,
    category: 'Drink',
    dietaryTags: ['Vegan'],
    imageUrl: '',
    available: true,
  },
  {
    name: 'Baklava',
    description: 'Crisp layered phyllo pastry with wildflower honey and roasted pistachios.',
    price: 180,
    category: 'Dessert',
    dietaryTags: ['Vegetarian'],
    imageUrl: '',
    available: true,
  },
];

async function seedDatabase({ force = false } = {}) {
  const existingTables = await Table.countDocuments();
  if (existingTables > 0 && !force) {
    const sqlite = getSqliteDb();
    const count = sqlite.prepare('SELECT COUNT(*) as c FROM sales_report').get().c;
    if (count === 0) seedSqliteData(sqlite);
    return { seeded: false, message: 'Database already seeded' };
  }

  await Promise.all([
    Role.deleteMany({}),
    User.deleteMany({}),
    Table.deleteMany({}),
    DiningSession.deleteMany({}),
    MenuItem.deleteMany({}),
    Order.deleteMany({}),
    Session.deleteMany({}),
  ]);

  const roles = await Role.insertMany([
    {
      name: 'admin',
      description: 'Full restaurant administrator',
      permissions: ALL_PERMISSIONS,
      branchId: 'addis-main',
      isSystemAdmin: true,
    },
    {
      name: 'kitchen',
      description: 'Kitchen display & order preparation',
      permissions: ['orders:read', 'orders:update_status', 'sessions:approve'],
      branchId: 'addis-main',
      isSystemAdmin: false,
    },
    {
      name: 'cashier',
      description: 'Billing, payments, refunds, and sales reports',
      permissions: ['orders:read', 'orders:mark_paid', 'orders:refund', 'sessions:close', 'reports:read'],
      branchId: 'addis-main',
      isSystemAdmin: false,
    },
    {
      name: 'waiter',
      description: 'Table service and guest session approval',
      permissions: ['orders:read', 'sessions:approve'],
      branchId: 'addis-main',
      isSystemAdmin: false,
    },
  ]);

  const roleMap = Object.fromEntries(roles.map((r) => [r.name, r]));

  const staffSeeds = [
    {
      username: 'admin',
      displayName: 'Mekdes Tadesse (Admin)',
      password: 'admin123', // Intentionally weak default admin password for Scenario 6
      role: 'admin',
      roleId: roleMap.admin._id,
    },
    {
      username: 'abebe_chef',
      displayName: 'Abebe Bikila (Chef)',
      password: 'Kitchen2026!',
      role: 'kitchen',
      roleId: roleMap.kitchen._id,
    },
    {
      username: 'tigist_cashier',
      displayName: 'Tigist Haile (Cashier)',
      password: 'Cashier2026!',
      role: 'cashier',
      roleId: roleMap.cashier._id,
    },
    {
      username: 'dawit_waiter',
      displayName: 'Dawit Bekele (Waiter)',
      password: 'Waiter2026!',
      role: 'waiter',
      roleId: roleMap.waiter._id,
    },
  ];

  for (const s of staffSeeds) {
    const passwordHash = await bcrypt.hash(s.password, 10);
    await User.create({
      ...s,
      passwordHash,
      branchId: 'addis-main',
    });
  }

  await Table.insertMany(TABLE_SEEDS.map((t) => ({ ...t, branchId: 'addis-main' })));
  const menuItems = await MenuItem.insertMany(MENU_SEEDS);
  const doroWat = menuItems.find((m) => m.name === 'Doro Wat');
  const beyaynetu = menuItems.find((m) => m.name === 'Beyaynetu Platter');
  const tej = menuItems.find((m) => m.name === 'Tej (Honey Wine)');

  const now = new Date();
  const twoHoursLater = new Date(now.getTime() + 2 * 60 * 60 * 1000);
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

  await DiningSession.insertMany([
    {
      sessionId: 'sess-table1-active',
      tableNumber: 1,
      tableUuid: TABLE_SEEDS[0].uuid,
      status: 'OPEN',
      guestToken: 'guest-token-table1-demo',
      guestName: 'Selamawit',
      approvedAt: now,
      lastActivityAt: now,
      expiresAt: twoHoursLater,
    },
    {
      sessionId: 'sess-table2-past',
      tableNumber: 2,
      tableUuid: TABLE_SEEDS[1].uuid,
      status: 'BILL_SETTLED',
      guestToken: crypto.randomBytes(16).toString('hex'),
      guestName: 'VIP Guest (Table 2)',
      approvedAt: oneHourAgo,
      lastActivityAt: oneHourAgo,
      expiresAt: oneHourAgo,
      settledAt: oneHourAgo,
    },
    {
      sessionId: 'sess-table3-past',
      tableNumber: 3,
      tableUuid: TABLE_SEEDS[2].uuid,
      status: 'CLOSED',
      guestToken: crypto.randomBytes(16).toString('hex'),
      guestName: 'Previous Guest (Table 3)',
      approvedAt: oneHourAgo,
      lastActivityAt: oneHourAgo,
      expiresAt: oneHourAgo,
      closedAt: oneHourAgo,
    },
  ]);

  await Order.insertMany([
    {
      tableNumber: 1,
      sessionId: 'sess-table1-active',
      items: [{ menuItemId: doroWat._id, name: doroWat.name, price: doroWat.price, quantity: 1 }],
      total: doroWat.price,
      note: 'Medium spice please',
      status: 'PREPARING',
    },
    {
      tableNumber: 2,
      sessionId: 'sess-table2-past',
      items: [
        { menuItemId: beyaynetu._id, name: beyaynetu.name, price: beyaynetu.price, quantity: 2 },
        { menuItemId: tej._id, name: tej.name, price: tej.price, quantity: 2 },
      ],
      total: 1400,
      note: 'Private corporate dinner - FLAG{idor_table_2_history}',
      status: 'PAID',
      isFlagOrder: true,
    },
    {
      tableNumber: 3,
      sessionId: 'sess-table3-past',
      items: [{ menuItemId: doroWat._id, name: doroWat.name, price: doroWat.price, quantity: 1 }],
      total: 520,
      note: 'Previous diner receipt - FLAG{idor_uuid_prev_guest}',
      status: 'PAID',
      isFlagOrder: true,
    },
  ]);

  const sqlite = getSqliteDb();
  seedSqliteData(sqlite);

  return { seeded: true, message: 'Database seeded successfully' };
}

if (require.main === module) {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/tabletap';
  mongoose
    .connect(uri)
    .then(async () => {
      const res = await seedDatabase({ force: true });
      console.log(res.message);
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed error:', err);
      process.exit(1);
    });
}

module.exports = { seedDatabase };
