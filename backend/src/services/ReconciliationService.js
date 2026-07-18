const { Sale } = require('../models');
const LedgerService = require('./LedgerService');
const AppError = require('../utils/AppError');
const {
  calculateFinalPayout,
  calculateRejectionAdjustment,
} = require('../utils/money');

/**
 * ReconciliationService — handles sale reconciliation (approve/reject).
 *
 * Business Rules:
 * 1. A sale can only be reconciled once (reconciledAt guard → 409 on retry).
 * 2. Invalid status transitions are rejected (e.g. pending → pending).
 * 3. Approved sale: final payout = earnings - advancePaid
 * 4. Rejected sale: advance paid becomes negative adjustment (-advancePaid)
 * 5. If no advance was paid, final payout = full earnings (approved) or 0 adjustment (rejected).
 */
class ReconciliationService {
  /**
   * Reconcile a sale to approved or rejected.
   *
   * @param {string} saleId
   * @param {string} newStatus - 'approved' or 'rejected'
   * @returns {Promise<Object>} The reconciled sale + ledger entry details
   * @throws {AppError} 404 if sale not found, 409 if already reconciled, 400 for invalid transition
   */
  static async reconcile(saleId, newStatus) {
    if (!['approved', 'rejected'].includes(newStatus)) {
      throw new AppError(
        'Invalid reconciliation status. Must be "approved" or "rejected".',
        400
      );
    }

    // Atomic conditional update: only succeeds if reconciledAt is still null
    const sale = await Sale.findOneAndUpdate(
      {
        _id: saleId,
        reconciledAt: null,
      },
      {
        $set: {
          status: newStatus,
          reconciledAt: new Date(),
        },
      },
      { new: true }
    );

    if (!sale) {
      // Check if sale exists at all
      const existingSale = await Sale.findById(saleId).lean();
      if (!existingSale) {
        throw new AppError('Sale not found', 404);
      }
      if (existingSale.reconciledAt) {
        throw new AppError(
          `Sale already reconciled as "${existingSale.status}" at ${existingSale.reconciledAt.toISOString()}`,
          409
        );
      }
      // Shouldn't reach here, but just in case
      throw new AppError('Unable to reconcile sale', 500);
    }

    // Calculate and record final payout / adjustment
    let ledgerEntry = null;

    if (newStatus === 'approved') {
      const finalAmount = calculateFinalPayout(
        sale.earnings,
        sale.advanceAmount
      );

      if (finalAmount > 0) {
        ledgerEntry = await LedgerService.record({
          userId: sale.userId.toString(),
          saleId: sale._id.toString(),
          type: 'final_adjustment',
          amount: finalAmount, // Positive = credit
          description: `Final payout for approved sale ${sale._id} — earnings ${sale.earnings} - advance ${sale.advanceAmount} = ${finalAmount}`,
        });
      }
      // If finalAmount is 0 (advance == earnings, edge case with rounding), no ledger entry needed
    } else if (newStatus === 'rejected') {
      const adjustment = calculateRejectionAdjustment(sale.advanceAmount);

      if (adjustment < 0) {
        ledgerEntry = await LedgerService.record({
          userId: sale.userId.toString(),
          saleId: sale._id.toString(),
          type: 'final_adjustment',
          amount: adjustment, // Negative = debit (clawback)
          description: `Rejection adjustment for sale ${sale._id} — advance clawback ${adjustment}`,
        });
      }
      // If no advance was paid (adjustment == 0), no ledger entry needed
    }

    return {
      sale: sale.toObject(),
      ledgerEntry,
    };
  }
}

module.exports = ReconciliationService;
