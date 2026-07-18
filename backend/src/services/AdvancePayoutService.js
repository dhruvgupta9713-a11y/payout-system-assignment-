const { Sale, AdvancePayoutTransaction } = require('../models');
const LedgerService = require('./LedgerService');
const { calculateAdvance } = require('../utils/money');

/**
 * AdvancePayoutService — handles advance payout logic.
 *
 * Business Rule:
 * - Every pending sale is eligible for a 10% advance payout.
 * - Once paid, a sale must NEVER receive another advance.
 * - Idempotency enforced via atomic findOneAndUpdate with { advancePaidAt: null } condition.
 *   If the condition doesn't match (already paid), update returns null → skip.
 */
class AdvancePayoutService {
  /**
   * Run the advance payout job.
   * Finds all pending sales without advance payout and processes them.
   *
   * @returns {Promise<{processed: number, skipped: number, errors: number}>}
   */
  static async runAdvancePayoutJob() {
    // Find all pending sales that haven't received advance
    const eligibleSales = await Sale.find({
      status: 'pending',
      advancePaidAt: null,
    }).lean();

    let processed = 0;
    let skipped = 0;
    let errors = 0;

    for (const sale of eligibleSales) {
      try {
        const result = await AdvancePayoutService.processAdvanceForSale(
          sale._id
        );
        if (result) {
          processed++;
        } else {
          skipped++; // Already processed by a concurrent run
        }
      } catch (err) {
        console.error(
          `Error processing advance for sale ${sale._id}:`,
          err.message
        );
        errors++;
      }
    }

    console.log(
      `Advance payout job complete: ${processed} processed, ${skipped} skipped, ${errors} errors`
    );
    return { processed, skipped, errors };
  }

  /**
   * Process advance payout for a single sale.
   * Uses atomic findOneAndUpdate to prevent double-payment.
   *
   * @param {string} saleId
   * @returns {Promise<Object|null>} The advance transaction, or null if already paid
   */
  static async processAdvanceForSale(saleId) {
    // Atomic conditional update: only succeeds if advancePaidAt is still null
    const updatedSale = await Sale.findOneAndUpdate(
      {
        _id: saleId,
        status: 'pending',
        advancePaidAt: null,
      },
      {
        $set: {
          advancePaidAt: new Date(),
          advanceAmount: 0, // Placeholder — will be set below after computing
        },
      },
      { new: false } // Return the OLD document to compute advance from original earnings
    );

    if (!updatedSale) {
      // Sale was already paid, or status changed, or doesn't exist
      return null;
    }

    const advanceAmount = calculateAdvance(updatedSale.earnings);

    if (advanceAmount <= 0) {
      // Earnings too small for meaningful advance, revert the advancePaidAt
      await Sale.updateOne(
        { _id: saleId },
        { $set: { advancePaidAt: null, advanceAmount: 0 } }
      );
      return null;
    }

    // Update with actual advance amount
    await Sale.updateOne(
      { _id: saleId },
      { $set: { advanceAmount } }
    );

    // Create audit trail
    const transaction = await AdvancePayoutTransaction.create({
      saleId: updatedSale._id,
      userId: updatedSale.userId,
      amount: advanceAmount,
      status: 'completed',
    });

    // Record in ledger + update user's withdrawable balance
    await LedgerService.record({
      userId: updatedSale.userId.toString(),
      saleId: updatedSale._id.toString(),
      type: 'advance',
      amount: advanceAmount, // Positive = credit
      description: `Advance payout (10%) for sale ${updatedSale._id} — ${updatedSale.brand}`,
    });

    return transaction;
  }
}

module.exports = AdvancePayoutService;
