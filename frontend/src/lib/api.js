const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';

/**
 * Generic fetch wrapper with error handling.
 */
async function apiFetch(endpoint, options = {}) {
  const url = `${API_URL}${endpoint}`;
  const config = {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  };

  const res = await fetch(url, config);
  const data = await res.json();

  if (!res.ok) {
    const error = new Error(data.error || 'API request failed');
    error.status = res.status;
    error.details = data.details;
    throw error;
  }

  return data;
}

// --- Health ---
export const checkHealth = () => apiFetch('/health');

// --- Users ---
export const getUsers = () => apiFetch('/users');
export const getUserBalance = (userId) => apiFetch(`/users/${userId}/balance`);
export const getUserLedger = (userId, params = {}) => {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`/users/${userId}/ledger${query ? `?${query}` : ''}`);
};

// --- Sales ---
export const getSales = (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`/sales${query ? `?${query}` : ''}`);
};

export const createSale = (data) =>
  apiFetch('/sales', {
    method: 'POST',
    body: JSON.stringify(data),
  });

// --- Advance Payout ---
export const runAdvancePayout = () =>
  apiFetch('/payouts/advance/run', { method: 'POST' });

// --- Reconciliation ---
export const reconcileSale = (saleId, status) =>
  apiFetch(`/sales/${saleId}/reconcile`, {
    method: 'POST',
    body: JSON.stringify({ status }),
  });

// --- Withdrawals ---
export const createWithdrawal = (data) =>
  apiFetch('/withdrawals', {
    method: 'POST',
    body: JSON.stringify(data),
  });

// --- Webhooks (for testing) ---
export const sendPayoutWebhook = (data) =>
  apiFetch('/webhooks/payout-status', {
    method: 'POST',
    body: JSON.stringify(data),
  });
