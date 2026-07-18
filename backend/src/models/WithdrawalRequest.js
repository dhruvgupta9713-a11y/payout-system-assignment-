const mongoose = require('mongoose');
const { Schema } = mongoose;

const WITHDRAWAL_STATUSES = [
  'pending',
  'processing',
  'completed',
  'failed',
  'cancelled',
  'rejected',
];

const withdrawalRequestSchema = new Schema(
  {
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
      enum: WITHDRAWAL_STATUSES,
      default: 'pending',
      index: true,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    /** Store the ledger entry ID for the debit, used by recovery to prevent double-credit */
    ledgerEntryId: {
      type: Schema.Types.ObjectId,
      ref: 'PayoutLedger',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

withdrawalRequestSchema.index({ userId: 1, createdAt: -1 });
withdrawalRequestSchema.index({ createdAt: 1 });

withdrawalRequestSchema.statics.STATUSES = WITHDRAWAL_STATUSES;

const WithdrawalRequest = mongoose.model(
  'WithdrawalRequest',
  withdrawalRequestSchema
);

module.exports = WithdrawalRequest;
