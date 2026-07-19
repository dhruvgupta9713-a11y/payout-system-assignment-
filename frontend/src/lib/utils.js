import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * shadcn/ui class name merger utility.
 */
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

/**
 * Format paise to rupees display string.
 * @param {number} paise - Amount in paise
 * @returns {string} Formatted string like "₹30.00"
 */
export function formatCurrency(paise) {
  if (paise == null || isNaN(paise)) return '₹0.00';
  return `₹${(paise / 100).toFixed(2)}`;
}

/**
 * Format a date string to local display format.
 * @param {string|Date} date
 * @returns {string}
 */
export function formatDate(date) {
  if (!date) return '—';
  return new Date(date).toLocaleString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Get time remaining until a date, in a human-readable format.
 * @param {string|Date} targetDate
 * @returns {{ hours: number, minutes: number, seconds: number, text: string, isExpired: boolean }}
 */
export function getTimeRemaining(targetDate) {
  if (!targetDate) return { hours: 0, minutes: 0, seconds: 0, text: '', isExpired: true };

  const diff = new Date(targetDate).getTime() - Date.now();
  if (diff <= 0) return { hours: 0, minutes: 0, seconds: 0, text: 'Available now', isExpired: true };

  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((diff % (1000 * 60)) / 1000);

  return {
    hours,
    minutes,
    seconds,
    text: `${hours}h ${minutes}m ${seconds}s`,
    isExpired: false,
  };
}

/**
 * Status badge color mapping.
 */
export const statusColors = {
  pending: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
  approved: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
  rejected: 'bg-rose-500/20 text-rose-400 border-rose-500/30',
  processing: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  completed: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
  failed: 'bg-rose-500/20 text-rose-400 border-rose-500/30',
  cancelled: 'bg-zinc-500/20 text-zinc-400 border-zinc-500/30',
};

/**
 * Ledger type display labels
 */
export const ledgerTypeLabels = {
  advance: '🔵 Advance Payout',
  final_adjustment: '🟢 Final Adjustment',
  withdrawal: '🔴 Withdrawal',
  recovery: '🟡 Recovery',
};
