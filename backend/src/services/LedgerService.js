const { PayoutLedger, User } = require('../models');
const { paiseToRupees } = require('../utils/money');

/**
 * LedgerService — Single source of truth for balance-affecting transactions.
 *
 * Every balance mutation goes through this service:
 * 1. Create a PayoutLedger entry
 * 2. Atomically update User.withdrawableBalance
 *
 * This ensures the cached balance field is always consistent with the ledger.
 */
class LedgerService {
  /**
   * Record a ledger entry and atomically update user's cached balance.
   *
   * @param {Object} params
   * @param {string} params.userId - User ID
   * @param {string|null} params.saleId - Related sale ID (nullable)
   * @param {string} params.type - 'advance' | 'final_adjustment' | 'withdrawal' | 'recovery'
   * @param {number} params.amount - Amount in paise (positive=credit, negative=debit)
   * @param {string} [params.description] - Human-readable description
   * @param {string|null} [params.withdrawalId] - Related withdrawal ID
   * @param {import('mongoose').ClientSession} [session] - Mongoose session for transactions
   * @returns {Promise<Object>} The created ledger entry
   */
  static async record({ userId, saleId, type, amount, description = '', withdrawalId = null }, session = null) {
    const opts = session ? { session } : {};

    // Create ledger entry
    const [entry] = await PayoutLedger.create(
      [
        {
          userId,
          saleId,
          type,
          amount,
          description,
          withdrawalId,
        },
      ],
      opts
    );

    // Atomically update cached balance
    await User.updateOne(
      { _id: userId },
      { $inc: { withdrawableBalance: amount } },
      opts
    );

    return entry;
  }

  /**
   * Get user's transaction history with pagination.
   *
   * @param {string} userId
   * @param {Object} [options]
   * @param {number} [options.page=1]
   * @param {number} [options.limit=50]
   * @param {string} [options.type] - Filter by ledger type
   * @returns {Promise<{entries: Array, total: number, page: number, totalPages: number}>}
   */
  static async getHistory(userId, { page = 1, limit = 50, type } = {}) {
    const filter = { userId };
    if (type) filter.type = type;

    const [entries, total] = await Promise.all([
      PayoutLedger.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('saleId', 'brand earnings status')
        .lean(),
      PayoutLedger.countDocuments(filter),
    ]);

    // Convert paise to rupees for display
    const formatted = entries.map((e) => ({
      ...e,
      amountRupees: paiseToRupees(e.amount),
    }));

    return {
      entries: formatted,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Compute balance summary from ledger (for verification / audit).
   * This should match User.withdrawableBalance.
   *
   * @param {string} userId
   * @returns {Promise<Object>} Summary with totals by type
   */
  static async getBalanceSummary(userId) {
    const pipeline = [
      { $match: { userId: require('mongoose').Types.ObjectId.createFromHexString(userId) } },
      {
        $group: {
          _id: '$type',
          total: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
    ];

    const results = await PayoutLedger.aggregate(pipeline);

    const summary = {
      advance: { total: 0, count: 0 },
      final_adjustment: { total: 0, count: 0 },
      withdrawal: { total: 0, count: 0 },
      recovery: { total: 0, count: 0 },
    };

    let computedBalance = 0;
    for (const r of results) {
      summary[r._id] = {
        total: r.total,
        totalRupees: paiseToRupees(r.total),
        count: r.count,
      };
      computedBalance += r.total;
    }

    return {
      summary,
      computedBalancePaise: computedBalance,
      computedBalanceRupees: paiseToRupees(computedBalance),
    };
  }
}

module.exports = LedgerService;
