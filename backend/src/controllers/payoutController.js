const { AdvancePayoutService, ReconciliationService } = require('../services');
const { paiseToRupees } = require('../utils/money');

class PayoutController {
  /**
   * POST /api/v1/payouts/advance/run — Manually trigger advance payout job.
   */
  static async runAdvancePayout(_req, res, next) {
    try {
      const result = await AdvancePayoutService.runAdvancePayoutJob();
      return res.json({
        success: true,
        message: 'Advance payout job completed',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/sales/:id/reconcile — Reconcile a sale.
   */
  static async reconcile(req, res, next) {
    try {
      const { id } = req.params;
      const { status } = req.body;

      const result = await ReconciliationService.reconcile(id, status);

      return res.json({
        success: true,
        message: `Sale reconciled as "${status}"`,
        data: {
          sale: {
            ...result.sale,
            earningsRupees: paiseToRupees(result.sale.earnings),
            advanceAmountRupees: paiseToRupees(result.sale.advanceAmount),
          },
          ledgerEntry: result.ledgerEntry
            ? {
                ...result.ledgerEntry.toObject
                  ? result.ledgerEntry.toObject()
                  : result.ledgerEntry,
                amountRupees: paiseToRupees(result.ledgerEntry.amount),
              }
            : null,
        },
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = PayoutController;
