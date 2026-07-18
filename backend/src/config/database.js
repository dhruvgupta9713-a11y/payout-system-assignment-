const mongoose = require('mongoose');
const config = require('./index');

/**
 * Connect to MongoDB.
 * Supports both local and Atlas connection strings.
 */
async function connectDB() {
  try {
    await mongoose.connect(config.mongodbUri, {
      // Fix SSL issues with newer Node.js versions (v20+) and Atlas
      tls: true,
      tlsAllowInvalidCertificates: true,
    });
    console.log(`✅ MongoDB connected: ${mongoose.connection.host}`);
  } catch (error) {
    console.error('❌ MongoDB connection error:', error.message);
    process.exit(1);
  }
}

/**
 * Disconnect from MongoDB (used in tests / graceful shutdown).
 */
async function disconnectDB() {
  await mongoose.disconnect();
  console.log('MongoDB disconnected');
}

module.exports = { connectDB, disconnectDB };
