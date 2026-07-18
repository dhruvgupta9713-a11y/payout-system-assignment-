const mongoose = require('mongoose');
const { User, WithdrawalRequest } = require('../models');
const LedgerService = require('./LedgerService');
const AppError = require('../utils/AppError');

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

/**
 * WithdrawalService — handles withdrawal requests.
 *
 * Business Rules:
 * 1. A user can request only ONE withdrawal every 24 hours.
 *    Track lastWithdrawalAt per user and validate on each request.
 * 2. Withdrawal amount must not exceed current withdrawable balance.
 * 3. Balance is debited atomically with the withdrawal creation.
 */
class WithdrawalService {
  /**
   * Request a withdrawal.
   *
   * @param {string} userId
   * @param {number} amountPaise - Amount in paise
   * @returns {Promise<Object>} The created withdrawal request
   * @throws {AppError} 404, 429 (24hr), 400 (overdraft)
   */
  static async requestWithdrawal(userId, amountPaise) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      // Fetch user within transaction for consistency
      const user = await User.findById(userId).session(session);
      if (!user) {
        throw new AppError('User not found', 404);
      }

      // Check 24-hour restriction
      if (user.lastWithdrawalAt) {
        const timeSinceLastWithdrawal =
          Date.now() - user.lastWithdrawalAt.getTime();
        if (timeSinceLastWithdrawal < TWENTY_FOUR_HOURS_MS) {
          const retryAfter = new Date(
            user.lastWithdrawalAt.getTime() + TWENTY_FOUR_HOURS_MS
          );
          throw new AppError(
            'Withdrawal restricted: only one withdrawal allowed every 24 hours',
            429,
            {
              retryAfter: retryAfter.toISOString(),
              remainingMs: TWENTY_FOUR_HOURS_MS - timeSinceLastWithdrawal,
            }
          );
        }
      }

      // Check balance
      if (user.withdrawableBalance < amountPaise) {
        throw new AppError(
          `Insufficient balance. Available: ${user.withdrawableBalance} paise, Requested: ${amountPaise} paise`,
          400
        );
      }

      // Create withdrawal request
      const [withdrawal] = await WithdrawalRequest.create(
        [
          {
            userId,
            amount: amountPaise,
            status: 'processing',
          },
        ],
        { session }
      );

      // Record debit in ledger (negative amount)
      const ledgerEntry = await LedgerService.record(
        {
          userId,
          saleId: null,
          type: 'withdrawal',
          amount: -amountPaise, // Negative = debit
          description: `Withdrawal request ${withdrawal._id}`,
          withdrawalId: withdrawal._id.toString(),
        },
        session
      );

      // Update withdrawal with ledger reference
      withdrawal.ledgerEntryId = ledgerEntry._id;

      // Update user's lastWithdrawalAt
      await User.updateOne(
        { _id: userId },
        { $set: { lastWithdrawalAt: new Date() } },
        { session }
      );

      await withdrawal.save({ session });

      await session.commitTransaction();

      return withdrawal.toObject();
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }
}

module.exports = WithdrawalService;
