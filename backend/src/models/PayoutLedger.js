const mongoose = require('mongoose');
const { Schema } = mongoose;

const LEDGER_TYPES = ['advance', 'final_adjustment', 'withdrawal', 'recovery'];

/**
 * Single source of truth for all balance-affecting transactions.
 * Never mutate User.withdrawableBalance directly — always create a ledger entry
 * and update the cached balance atomically.
 *
 * Positive amounts = credit (advance, final_adjustment for approved, recovery)
 * Negative amounts = debit (withdrawal, final_adjustment for rejected)
 */
const payoutLedgerSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    saleId: {
      type: Schema.Types.ObjectId,
      ref: 'Sale',
      default: null,
    },
    /** Type of transaction */
    type: {
      type: String,
      enum: LEDGER_TYPES,
      required: true,
    },
    /** Amount in PAISE. Positive = credit, Negative = debit. */
    amount: {
      type: Number,
      required: true,
      validate: {
        validator: Number.isInteger,
        message: 'Amount must be an integer (paise)',
      },
    },
    /** Optional reference to the related withdrawal */
    withdrawalId: {
      type: Schema.Types.ObjectId,
      ref: 'WithdrawalRequest',
      default: null,
    },
    /** Description for human readability */
    description: {
      type: String,
      default: '',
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

payoutLedgerSchema.index({ userId: 1, createdAt: -1 });
payoutLedgerSchema.index({ saleId: 1, type: 1 });
payoutLedgerSchema.index({ createdAt: 1 });

payoutLedgerSchema.statics.TYPES = LEDGER_TYPES;

const PayoutLedger = mongoose.model('PayoutLedger', payoutLedgerSchema);

module.exports = PayoutLedger;
