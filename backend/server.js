const app = require('./src/app');
const config = require('./src/config');
const { connectDB } = require('./src/config/database');
const { startAdvancePayoutCron } = require('./src/jobs/advancePayoutJob');

async function startServer() {
  // Connect to MongoDB
  await connectDB();

  // Start cron jobs
  startAdvancePayoutCron();

  // Start Express server
  const server = app.listen(config.port, () => {
    console.log(`🚀 Server running on port ${config.port} (${config.nodeEnv})`);
    console.log(`📡 API base: http://localhost:${config.port}/api/v1`);
    console.log(`❤️  Health:   http://localhost:${config.port}/api/v1/health`);
  });

  // Graceful shutdown
  const shutdown = async (signal) => {
    console.log(`\n${signal} received. Shutting down gracefully...`);
    server.close(async () => {
      const { disconnectDB } = require('./src/config/database');
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
