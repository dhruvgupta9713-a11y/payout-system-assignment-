const { WithdrawalService } = require('../services');
const { paiseToRupees } = require('../utils/money');

class WithdrawalController {
  /**
   * POST /api/v1/withdrawals — Request a withdrawal.
   */
  static async create(req, res, next) {
    try {
      const { userId, amount } = req.body;

      const withdrawal = await WithdrawalService.requestWithdrawal(
        userId,
        amount
      );

      return res.status(201).json({
        success: true,
        message: 'Withdrawal request created successfully',
        data: {
          ...withdrawal,
          amountRupees: paiseToRupees(withdrawal.amount),
        },
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = WithdrawalController;
