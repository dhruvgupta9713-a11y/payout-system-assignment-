const { Sale, User } = require('../models');
const { paiseToRupees } = require('../utils/money');

class SaleController {
  /**
   * POST /api/v1/sales — Create a new sale.
   */
  static async create(req, res, next) {
    try {
      const { userId, brand, earnings } = req.body;

      // Verify user exists
      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({ success: false, error: 'User not found' });
      }

      const sale = await Sale.create({
        userId,
        brand,
        earnings, // Already in paise from validation
        status: 'pending',
      });

      return res.status(201).json({
        success: true,
        data: {
          ...sale.toObject(),
          earningsRupees: paiseToRupees(sale.earnings),
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/sales — List sales with optional filters.
   */
  static async list(req, res, next) {
    try {
      const { userId, status, page, limit } = req.query;

      const filter = {};
      if (userId) filter.userId = userId;
      if (status) filter.status = status;

      const [sales, total] = await Promise.all([
        Sale.find(filter)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .populate('userId', 'name email')
          .lean(),
        Sale.countDocuments(filter),
      ]);

      const formatted = sales.map((s) => ({
        ...s,
        earningsRupees: paiseToRupees(s.earnings),
        advanceAmountRupees: paiseToRupees(s.advanceAmount),
      }));

      return res.json({
        success: true,
        data: formatted,
        pagination: {
          total,
          page,
          totalPages: Math.ceil(total / limit),
          limit,
        },
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = SaleController;
