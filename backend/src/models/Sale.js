const mongoose = require('mongoose');
const { Schema } = mongoose;

const SALE_STATUSES = ['pending', 'approved', 'rejected'];

const saleSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'userId is required'],
      index: true,
    },
    brand: {
      type: String,
      required: [true, 'Brand is required'],
      trim: true,
    },
    /**
     * Earnings in PAISE (integer). Never store raw floats for currency.
     * e.g. ₹30.00 → 3000 paise
     */
    earnings: {
      type: Number,
      required: [true, 'Earnings is required'],
      validate: {
        validator: (v) => Number.isInteger(v) && v > 0,
        message: 'Earnings must be a positive integer (paise)',
      },
    },
    status: {
      type: String,
      enum: SALE_STATUSES,
      default: 'pending',
      index: true,
    },
    /**
     * Advance payout amount in PAISE.
     * Set atomically by findOneAndUpdate with { advancePaidAt: null } guard.
     */
    advanceAmount: {
      type: Number,
      default: 0,
      validate: {
        validator: Number.isInteger,
        message: 'advanceAmount must be an integer (paise)',
      },
    },
    /**
     * Timestamp when advance payout was issued.
     * Null means no advance has been paid — used as idempotency guard.
     */
    advancePaidAt: {
      type: Date,
      default: null,
    },
    /**
     * Timestamp when the sale was reconciled (approved/rejected).
     * Non-null means reconciliation has already happened — used to reject re-reconciliation (409).
     */
    reconciledAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for advance payout job (find pending sales without advance)
saleSchema.index({ status: 1, advancePaidAt: 1 });
saleSchema.index({ createdAt: 1 });

saleSchema.statics.STATUSES = SALE_STATUSES;

const Sale = mongoose.model('Sale', saleSchema);

module.exports = Sale;
