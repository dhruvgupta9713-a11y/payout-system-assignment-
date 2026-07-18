const { PayoutRecoveryService } = require('../services');

class WebhookController {
  /**
   * POST /api/v1/webhooks/payout-status — Simulated gateway webhook.
   * Handles completed/failed/cancelled/rejected payout status updates.
   */
  static async payoutStatus(req, res, next) {
    try {
      const { withdrawalId, status } = req.body;

      const result = await PayoutRecoveryService.processPayoutStatus(
        withdrawalId,
        status
      );

      return res.json({
        success: true,
        message: result.message,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = WebhookController;
