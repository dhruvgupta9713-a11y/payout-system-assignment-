/**
 * Seed script — populates the database with reference data.
 *
 * Creates sample users and pending sales for testing.
 * Run with: npm run seed
 */

require('dotenv').config();
const mongoose = require('mongoose');
const config = require('./src/config');
const { User, Sale } = require('./src/models');

const USERS = [
  { name: 'Aarav Sharma', email: 'aarav@example.com' },
  { name: 'Priya Patel', email: 'priya@example.com' },
  { name: 'Rohit Kumar', email: 'rohit@example.com' },
  { name: 'Sneha Gupta', email: 'sneha@example.com' },
  { name: 'Vikram Singh', email: 'vikram@example.com' },
];

/**
 * Generate sales data for a given user.
 * Amounts in PAISE (integer).
 */
function generateSales(userId) {
  const brands = [
    'Amazon',
    'Flipkart',
    'Myntra',
    'Ajio',
    'Nykaa',
    'Meesho',
    'Swiggy',
    'Zomato',
    'PhonePe',
    'Paytm',
  ];

  const sales = [];
  const numSales = Math.floor(Math.random() * 6) + 3; // 3–8 sales per user

  for (let i = 0; i < numSales; i++) {
    const brand = brands[Math.floor(Math.random() * brands.length)];
    // Random earnings between ₹10 and ₹500 (1000–50000 paise)
    const earnings = Math.floor(Math.random() * 49001) + 1000;

    sales.push({
      userId,
      brand,
      earnings,
      status: 'pending',
    });
  }

  return sales;
}

async function seed() {
  try {
    console.log('🌱 Connecting to database...');
    await mongoose.connect(config.mongodbUri);
    console.log('✅ Connected');

    // Clear existing data
    console.log('🗑️  Clearing existing data...');
    await Promise.all([
      User.deleteMany({}),
      Sale.deleteMany({}),
    ]);

    // Create users
    console.log('👥 Creating users...');
    const createdUsers = await User.insertMany(USERS);
    console.log(`   Created ${createdUsers.length} users`);

    // Create sales for each user
    console.log('💰 Creating sales...');
    let totalSales = 0;
    for (const user of createdUsers) {
      const salesData = generateSales(user._id);
      await Sale.insertMany(salesData);
      totalSales += salesData.length;
      console.log(`   ${user.name}: ${salesData.length} sales`);
    }
    console.log(`   Total: ${totalSales} sales`);

    // Print summary
    console.log('\n📊 Seed Summary:');
    console.log('─'.repeat(50));
    for (const user of createdUsers) {
      const userSales = await Sale.find({ userId: user._id }).lean();
      const totalEarnings = userSales.reduce((sum, s) => sum + s.earnings, 0);
      console.log(
        `  ${user.name} (${user._id}): ${userSales.length} sales, ₹${(totalEarnings / 100).toFixed(2)} total earnings`
      );
    }
    console.log('─'.repeat(50));

    console.log('\n✅ Seed completed successfully!');
    console.log('\nNext steps:');
    console.log('  1. Start the server:  npm run dev');
    console.log('  2. Run advance payout: POST /api/v1/payouts/advance/run');
    console.log('  3. Reconcile sales:   POST /api/v1/sales/:id/reconcile');
  } catch (error) {
    console.error('❌ Seed error:', error.message);
  } finally {
    await mongoose.disconnect();
    console.log('Database disconnected');
  }
}

seed();
