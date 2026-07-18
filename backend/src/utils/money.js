/**
 * Money math helpers using integer PAISE internally.
 * 1 Rupee = 100 Paise
 *
 * NEVER use raw floats for currency arithmetic.
 * All amounts stored and computed as integers (paise).
 * Conversion to rupees happens only at the API boundary for display.
 */

/**
 * Convert rupees (float) to paise (integer).
 * Rounds to nearest integer to handle floating-point artifacts.
 * @param {number} rupees - Amount in rupees (e.g. 30.50)
 * @returns {number} Amount in paise (e.g. 3050)
 */
function rupeesToPaise(rupees) {
  return Math.round(rupees * 100);
}

/**
 * Convert paise (integer) to rupees (float) for display.
 * @param {number} paise - Amount in paise (e.g. 3050)
 * @returns {number} Amount in rupees (e.g. 30.50)
 */
function paiseToRupees(paise) {
  return paise / 100;
}

/**
 * Calculate advance payout amount (10% of earnings).
 * Uses integer math: floor to avoid overpaying fractional paise.
 * @param {number} earningsPaise - Earnings in paise
 * @returns {number} Advance amount in paise
 */
function calculateAdvance(earningsPaise) {
  return Math.floor(earningsPaise * 0.1);
}

/**
 * Calculate final payout for an approved sale.
 * finalPayout = earnings - advancePaid
 * @param {number} earningsPaise - Total earnings in paise
 * @param {number} advancePaidPaise - Advance already paid in paise
 * @returns {number} Remaining payout in paise
 */
function calculateFinalPayout(earningsPaise, advancePaidPaise) {
  return earningsPaise - advancePaidPaise;
}

/**
 * Calculate adjustment for a rejected sale.
 * If advance was paid, it becomes a negative adjustment.
 * @param {number} advancePaidPaise - Advance already paid in paise
 * @returns {number} Negative adjustment in paise (e.g. -500 for ₹5 advance)
 */
function calculateRejectionAdjustment(advancePaidPaise) {
  return advancePaidPaise > 0 ? -advancePaidPaise : 0;
}

/**
 * Format paise amount for display.
 * @param {number} paise - Amount in paise
 * @returns {string} Formatted string (e.g. "₹30.50")
 */
function formatPaise(paise) {
  return `₹${paiseToRupees(paise).toFixed(2)}`;
}

module.exports = {
  rupeesToPaise,
  paiseToRupees,
  calculateAdvance,
  calculateFinalPayout,
  calculateRejectionAdjustment,
  formatPaise,
};
