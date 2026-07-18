const cron = require('node-cron');
const config = require('../config');
const { AdvancePayoutService } = require('../services');

let cronTask = null;

/**
 * Start the advance payout cron job.
 * Schedule is configured via ADVANCE_PAYOUT_CRON env var (default: daily at midnight).
 */
function startAdvancePayoutCron() {
  const schedule = config.advancePayoutCron;

  if (!cron.validate(schedule)) {
    console.error(`Invalid cron expression: ${schedule}`);
    return;
  }

  cronTask = cron.schedule(schedule, async () => {
    console.log(`⏰ [${new Date().toISOString()}] Running advance payout cron job...`);
    try {
      const result = await AdvancePayoutService.runAdvancePayoutJob();
      console.log(`✅ Advance payout cron completed:`, result);
    } catch (error) {
      console.error('❌ Advance payout cron error:', error.message);
    }
  });

  console.log(`📅 Advance payout cron scheduled: "${schedule}"`);
}

/**
 * Stop the cron job (for graceful shutdown / testing).
 */
function stopAdvancePayoutCron() {
  if (cronTask) {
    cronTask.stop();
    cronTask = null;
    console.log('Advance payout cron stopped');
  }
}

module.exports = { startAdvancePayoutCron, stopAdvancePayoutCron };
