const { User } = require('../models');
const { LedgerService } = require('../services');
const { paiseToRupees } = require('../utils/money');
const AppError = require('../utils/AppError');

class UserController {
  /**
   * GET /api/v1/users/:id/balance — Get withdrawable balance + summary.
   */
  static async getBalance(req, res, next) {
    try {
      const { id } = req.params;

      const user = await User.findById(id).lean();
      if (!user) {
        throw new AppError('User not found', 404);
      }

      const summary = await LedgerService.getBalanceSummary(id);

      return res.json({
        success: true,
        data: {
          userId: user._id,
          name: user.name,
          email: user.email,
          withdrawableBalancePaise: user.withdrawableBalance,
          withdrawableBalanceRupees: paiseToRupees(user.withdrawableBalance),
          lastWithdrawalAt: user.lastWithdrawalAt,
          ledgerSummary: summary,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/users/:id/ledger — Full transaction history.
   */
  static async getLedger(req, res, next) {
    try {
      const { id } = req.params;

      const user = await User.findById(id).lean();
      if (!user) {
        throw new AppError('User not found', 404);
      }

      const { page, limit, type } = req.query;
      const result = await LedgerService.getHistory(id, { page, limit, type });

      return res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/users — List all users (for frontend dropdown).
   */
  static async listUsers(_req, res, next) {
    try {
      const users = await User.find()
        .select('name email withdrawableBalance lastWithdrawalAt')
        .lean();

      const formatted = users.map((u) => ({
        ...u,
        withdrawableBalanceRupees: paiseToRupees(u.withdrawableBalance),
      }));

      return res.json({
        success: true,
        data: formatted,
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = UserController;
