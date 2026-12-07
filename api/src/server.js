const mongoose = require('mongoose');
const app = require('./app');
const { seedDatabase } = require('./seed');

const PORT = Number(process.env.PORT || 3001);
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/tabletap';

async function start() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('Connected to MongoDB');
    const seedRes = await seedDatabase({ force: false });
    console.log('Seed check:', seedRes.message);

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`TableTap API listening on port ${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start TableTap API:', err);
    process.exit(1);
  }
}

start();
