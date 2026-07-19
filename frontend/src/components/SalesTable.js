'use client';

import { useState, useEffect, useCallback } from 'react';
import { getSales, runAdvancePayout, reconcileSale } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/utils';
import { useToast } from './Toast';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Card } from './ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from './ui/dialog';
import { Zap, Filter, RefreshCw, CheckCircle2, XCircle, Loader2 } from 'lucide-react';

export default function SalesTable() {
  const [sales, setSales] = useState([]);
  const [pagination, setPagination] = useState({});
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ status: '', userId: '' });
  const [advanceLoading, setAdvanceLoading] = useState(false);
  const [reconcileModal, setReconcileModal] = useState(null);
  const toast = useToast();

  const fetchSales = useCallback(async () => {
    try {
      setLoading(true);
      const params = {};
      if (filters.status) params.status = filters.status;
      if (filters.userId) params.userId = filters.userId;
      const data = await getSales(params);
      setSales(data.data);
      setPagination(data.pagination);
    } catch (err) {
      toast.error('Failed to load sales: ' + err.message);
    } finally {
      setLoading(false);
    }
  }, [filters, toast]);

  useEffect(() => {
    fetchSales();
  }, [fetchSales]);

  const handleRunAdvance = async () => {
    try {
      setAdvanceLoading(true);
      const result = await runAdvancePayout();
      toast.success(
        `Advance payout complete: ${result.data.processed} processed, ${result.data.skipped} skipped`
      );
      fetchSales();
    } catch (err) {
      toast.error('Advance payout failed: ' + err.message);
    } finally {
      setAdvanceLoading(false);
    }
  };

  const handleReconcile = async (saleId, status) => {
    try {
      await reconcileSale(saleId, status);
      toast.success(`Sale ${status} successfully`);
      setReconcileModal(null);
      fetchSales();
    } catch (err) {
      toast.error('Reconciliation failed: ' + err.message);
    }
  };

  return (
    <div>
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold text-white">Sales</h2>
          <p className="text-zinc-400 text-sm mt-1">
            {pagination.total || 0} total sales
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={fetchSales}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          <Button onClick={handleRunAdvance} disabled={advanceLoading}>
            {advanceLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Zap className="h-4 w-4" />
            )}
            Run Advance Payout
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-6 items-center">
        <Filter className="h-4 w-4 text-zinc-500" />
        <select
          value={filters.status}
          onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
          className="px-3 py-2 bg-zinc-800/80 border border-zinc-700 rounded-lg text-sm text-zinc-200 focus:outline-none focus:border-violet-500 transition-colors"
        >
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
        <input
          type="text"
          placeholder="Filter by User ID..."
          value={filters.userId}
          onChange={(e) => setFilters((f) => ({ ...f, userId: e.target.value }))}
          className="px-3 py-2 bg-zinc-800/80 border border-zinc-700 rounded-lg text-sm text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-violet-500 transition-colors w-64"
        />
      </div>

      {/* Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-zinc-800 bg-zinc-900/80">
                <th className="text-left px-4 py-3 text-xs font-semibold text-zinc-400 uppercase tracking-wider">Brand</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-zinc-400 uppercase tracking-wider">User</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-zinc-400 uppercase tracking-wider">Earnings</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-zinc-400 uppercase tracking-wider">Advance</th>
                <th className="text-center px-4 py-3 text-xs font-semibold text-zinc-400 uppercase tracking-wider">Status</th>
                <th className="text-center px-4 py-3 text-xs font-semibold text-zinc-400 uppercase tracking-wider">Advance Paid</th>
                <th className="text-center px-4 py-3 text-xs font-semibold text-zinc-400 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/50">
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-zinc-500">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto text-violet-500" />
                  </td>
                </tr>
              ) : sales.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-zinc-500">
                    No sales found
                  </td>
                </tr>
              ) : (
                sales.map((sale) => (
                  <tr key={sale._id} className="hover:bg-zinc-800/30 transition-colors">
                    <td className="px-4 py-3">
                      <span className="text-sm font-medium text-white">{sale.brand}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-sm text-zinc-300">
                        {sale.userId?.name || sale.userId}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="text-sm font-mono text-emerald-400">
                        {formatCurrency(sale.earnings)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="text-sm font-mono text-violet-400">
                        {sale.advanceAmount > 0
                          ? formatCurrency(sale.advanceAmount)
                          : '—'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <Badge variant={sale.status}>{sale.status}</Badge>
                    </td>
                    <td className="px-4 py-3 text-center text-xs text-zinc-500">
                      {sale.advancePaidAt ? formatDate(sale.advancePaidAt) : '—'}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {sale.status === 'pending' && !sale.reconciledAt && (
                        <div className="flex justify-center gap-1.5">
                          <Button
                            variant="success"
                            size="sm"
                            onClick={() =>
                              setReconcileModal({ sale, action: 'approved' })
                            }
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approve
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() =>
                              setReconcileModal({ sale, action: 'rejected' })
                            }
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Reject
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Reconcile Confirmation Dialog (shadcn/ui) */}
      <Dialog
        open={!!reconcileModal}
        onOpenChange={(open) => !open && setReconcileModal(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Reconciliation</DialogTitle>
            <DialogDescription>
              Are you sure you want to{' '}
              <span
                className={
                  reconcileModal?.action === 'approved'
                    ? 'text-emerald-400 font-semibold'
                    : 'text-rose-400 font-semibold'
                }
              >
                {reconcileModal?.action === 'approved' ? 'approve' : 'reject'}
              </span>{' '}
              the sale for{' '}
              <span className="text-white font-medium">
                {reconcileModal?.sale?.brand}
              </span>{' '}
              ({formatCurrency(reconcileModal?.sale?.earnings)})?
            </DialogDescription>
          </DialogHeader>

          {reconcileModal?.action === 'approved' && (
            <p className="text-zinc-500 text-xs">
              Final payout:{' '}
              <span className="text-emerald-400 font-mono">
                {formatCurrency(
                  (reconcileModal?.sale?.earnings || 0) -
                    (reconcileModal?.sale?.advanceAmount || 0)
                )}
              </span>
            </p>
          )}
          {reconcileModal?.action === 'rejected' &&
            reconcileModal?.sale?.advanceAmount > 0 && (
              <p className="text-rose-400/70 text-xs">
                ⚠ Advance of{' '}
                {formatCurrency(reconcileModal.sale.advanceAmount)} will be
                clawed back
              </p>
            )}

          <DialogFooter>
            <Button variant="ghost" onClick={() => setReconcileModal(null)}>
              Cancel
            </Button>
            <Button
              variant={
                reconcileModal?.action === 'approved'
                  ? 'success'
                  : 'destructive'
              }
              onClick={() =>
                handleReconcile(
                  reconcileModal.sale._id,
                  reconcileModal.action
                )
              }
            >
              {reconcileModal?.action === 'approved' ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <XCircle className="h-4 w-4" />
              )}
              Confirm{' '}
              {reconcileModal?.action === 'approved' ? 'Approval' : 'Rejection'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
