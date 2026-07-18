const mongoose = require('mongoose');
const { Schema } = mongoose;

const userSchema = new Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    /**
     * Cached/denormalized withdrawable balance in PAISE (integer).
     * Updated atomically alongside every ledger entry.
     * The PayoutLedger is the source of truth; this field enables O(1) reads.
     * Can go negative when rejected-sale adjustments exceed approved payouts.
     */
    withdrawableBalance: {
      type: Number,
      default: 0,
      validate: {
        validator: Number.isInteger,
        message: 'withdrawableBalance must be an integer (paise)',
      },
    },
    /**
     * Timestamp of the user's last *successful* withdrawal.
     * Used to enforce the 24-hour withdrawal restriction.
     * Reset on payout recovery so failed payouts don't block future withdrawals.
     */
    lastWithdrawalAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

const User = mongoose.model('User', userSchema);

module.exports = User;
