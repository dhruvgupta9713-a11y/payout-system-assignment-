const mongoose = require('mongoose');
const { Schema } = mongoose;

/**
 * Audit trail for advance payouts.
 * saleId acts as a natural idempotency key — one advance per sale.
 */
const advancePayoutTransactionSchema = new Schema(
  {
    saleId: {
      type: Schema.Types.ObjectId,
      ref: 'Sale',
      required: true,
      unique: true, // Enforces one advance per sale at the DB level
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    /** Amount in PAISE */
    amount: {
      type: Number,
      required: true,
      validate: {
        validator: (v) => Number.isInteger(v) && v > 0,
        message: 'Amount must be a positive integer (paise)',
      },
    },
    status: {
      type: String,
      enum: ['completed'],
      default: 'completed',
    },
  },
  {
    timestamps: true,
  }
);

advancePayoutTransactionSchema.index({ createdAt: 1 });

const AdvancePayoutTransaction = mongoose.model(
  'AdvancePayoutTransaction',
  advancePayoutTransactionSchema
);

module.exports = AdvancePayoutTransaction;
