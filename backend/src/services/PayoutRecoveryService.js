const mongoose = require('mongoose');
const { WithdrawalRequest, User } = require('../models');
const LedgerService = require('./LedgerService');
const AppError = require('../utils/AppError');

/**
 * PayoutRecoveryService — handles failed/cancelled/rejected payout recovery.
 *
 * Business Rules:
 * 1. If an initiated payout is later cancelled/rejected/failed (via webhook),
 *    credit that amount back into the user's withdrawable balance.
 * 2. Allow another withdrawal without triggering the 24hr restriction from
 *    the original failed attempt (reset lastWithdrawalAt).
 * 3. Guard against double-crediting: only recover if withdrawal is in a
 *    recoverable state (processing/pending → failed status transition).
 */
class PayoutRecoveryService {
  /**
   * Process payout status update from gateway webhook.
   *
   * @param {string} withdrawalId
   * @param {string} newStatus - 'completed' | 'failed' | 'cancelled' | 'rejected'
   * @returns {Promise<Object>} Result with recovery details
   * @throws {AppError} 404, 409
   */
  static async processPayoutStatus(withdrawalId, newStatus) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const withdrawal = await WithdrawalRequest.findById(withdrawalId).session(
        session
      );

      if (!withdrawal) {
        throw new AppError('Withdrawal request not found', 404);
      }

      // Guard against invalid status transitions
      const validTransitions = {
        pending: ['processing', 'completed', 'failed', 'cancelled', 'rejected'],
        processing: ['completed', 'failed', 'cancelled', 'rejected'],
      };

      const allowed = validTransitions[withdrawal.status];
      if (!allowed || !allowed.includes(newStatus)) {
        throw new AppError(
          `Invalid status transition: ${withdrawal.status} → ${newStatus}`,
          409
        );
      }

      // Update withdrawal status
      withdrawal.status = newStatus;

      if (newStatus === 'completed') {
        withdrawal.completedAt = new Date();
        await withdrawal.save({ session });
        await session.commitTransaction();
        return {
          withdrawal: withdrawal.toObject(),
          recovered: false,
          message: 'Payout completed successfully',
        };
      }

      // Failed/cancelled/rejected → trigger recovery
      withdrawal.completedAt = new Date();
      await withdrawal.save({ session });

      // Credit the amount back
      await LedgerService.record(
        {
          userId: withdrawal.userId.toString(),
          saleId: null,
          type: 'recovery',
          amount: withdrawal.amount, // Positive = credit (reversal)
          description: `Recovery for ${newStatus} withdrawal ${withdrawal._id}`,
          withdrawalId: withdrawal._id.toString(),
        },
        session
      );

      // Reset lastWithdrawalAt so the failed attempt doesn't block future withdrawals
      // Find the user's most recent *successful* withdrawal before this one
      const lastSuccessful = await WithdrawalRequest.findOne({
        userId: withdrawal.userId,
        status: 'completed',
        _id: { $ne: withdrawal._id },
      })
        .sort({ completedAt: -1 })
        .session(session)
        .lean();

      await User.updateOne(
        { _id: withdrawal.userId },
        {
          $set: {
            lastWithdrawalAt: lastSuccessful
              ? lastSuccessful.completedAt
              : null,
          },
        },
        { session }
      );

      await session.commitTransaction();

      return {
        withdrawal: withdrawal.toObject(),
        recovered: true,
        amountRecovered: withdrawal.amount,
        message: `Payout ${newStatus}: ${withdrawal.amount} paise credited back to user`,
      };
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }
}

module.exports = PayoutRecoveryService;
