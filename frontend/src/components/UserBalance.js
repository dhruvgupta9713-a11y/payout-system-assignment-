'use client';

import { useState, useEffect, useCallback } from 'react';
import { getUsers, getUserBalance, getUserLedger } from '@/lib/api';
import { formatCurrency, formatDate, ledgerTypeLabels } from '@/lib/utils';
import { useToast } from './Toast';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Wallet, Clock, ShieldCheck, ChevronLeft, ChevronRight, ArrowUpRight, ArrowDownRight } from 'lucide-react';

export default function UserBalance() {
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [balance, setBalance] = useState(null);
  const [ledger, setLedger] = useState({ entries: [], total: 0 });
  const [loading, setLoading] = useState(false);
  const [ledgerPage, setLedgerPage] = useState(1);
  const toast = useToast();

  useEffect(() => {
    const loadUsers = async () => {
      try {
        const data = await getUsers();
        setUsers(data.data);
        if (data.data.length > 0) {
          setSelectedUser(data.data[0]._id);
        }
      } catch (err) {
        toast.error('Failed to load users: ' + err.message);
      }
    };
    loadUsers();
  }, [toast]);

  const fetchUserData = useCallback(async () => {
    if (!selectedUser) return;
    try {
      setLoading(true);
      const [balData, ledgerData] = await Promise.all([
        getUserBalance(selectedUser),
        getUserLedger(selectedUser, { page: ledgerPage, limit: 20 }),
      ]);
      setBalance(balData.data);
      setLedger(ledgerData.data);
    } catch (err) {
      toast.error('Failed to load user data: ' + err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedUser, ledgerPage, toast]);

  useEffect(() => {
    fetchUserData();
  }, [fetchUserData]);

  return (
    <div>
      <h2 className="text-2xl font-bold text-white mb-6">User Balance & Ledger</h2>

      {/* User Selector */}
      <div className="mb-6">
        <select
          value={selectedUser || ''}
          onChange={(e) => {
            setSelectedUser(e.target.value);
            setLedgerPage(1);
          }}
          className="px-4 py-2.5 bg-zinc-800/80 border border-zinc-700 rounded-lg text-sm text-zinc-200 focus:outline-none focus:border-violet-500 transition-colors min-w-[250px]"
        >
          {users.map((u) => (
            <option key={u._id} value={u._id}>
              {u.name} ({u.email})
            </option>
          ))}
        </select>
      </div>

      {loading && !balance ? (
        <div className="text-center py-12">
          <span className="inline-block w-8 h-8 border-2 border-zinc-600 border-t-violet-500 rounded-full animate-spin" />
        </div>
      ) : balance ? (
        <>
          {/* Balance Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
            <Card className="bg-gradient-to-br from-violet-600/20 to-indigo-600/20 border-violet-500/30">
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-semibold text-violet-300 uppercase tracking-wider flex items-center gap-2">
                  <Wallet className="h-4 w-4" />
                  Withdrawable Balance
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold text-white font-mono">
                  {formatCurrency(balance.withdrawableBalancePaise)}
                </p>
                {balance.withdrawableBalancePaise < 0 && (
                  <p className="text-xs text-amber-400 mt-1">
                    ⚠ Negative — future payouts will offset
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-semibold text-zinc-400 uppercase tracking-wider flex items-center gap-2">
                  <Clock className="h-4 w-4" />
                  Last Withdrawal
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-lg font-medium text-zinc-200">
                  {formatDate(balance.lastWithdrawalAt)}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-semibold text-zinc-400 uppercase tracking-wider flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4" />
                  Ledger Balance (Audit)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-lg font-mono font-medium text-zinc-200">
                  {formatCurrency(
                    balance.ledgerSummary?.computedBalancePaise || 0
                  )}
                </p>
                <p className="text-xs text-zinc-600 mt-1">Source of truth verification</p>
              </CardContent>
            </Card>
          </div>

          {/* Ledger Summary */}
          {balance.ledgerSummary?.summary && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
              {Object.entries(balance.ledgerSummary.summary).map(
                ([type, data]) => (
                  <div
                    key={type}
                    className="bg-zinc-900/30 border border-zinc-800/50 rounded-lg p-3"
                  >
                    <p className="text-xs text-zinc-500 mb-1">
                      {ledgerTypeLabels[type] || type}
                    </p>
                    <p className="text-sm font-mono text-zinc-200">
                      {formatCurrency(data.total || 0)}
                    </p>
                    <p className="text-xs text-zinc-600">{data.count || 0} entries</p>
                  </div>
                )
              )}
            </div>
          )}

          {/* Ledger Table */}
          <Card className="overflow-hidden">
            <CardHeader className="border-b border-zinc-800 bg-zinc-900/80 py-3">
              <CardTitle className="text-sm">
                Transaction History
                <span className="text-zinc-600 font-normal ml-2">
                  ({ledger.total} entries)
                </span>
              </CardTitle>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-zinc-800">
                    <th className="text-left px-4 py-2.5 text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                      Type
                    </th>
                    <th className="text-right px-4 py-2.5 text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                      Amount
                    </th>
                    <th className="text-left px-4 py-2.5 text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                      Description
                    </th>
                    <th className="text-left px-4 py-2.5 text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                      Date
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/50">
                  {ledger.entries.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="text-center py-8 text-zinc-500 text-sm"
                      >
                        No transactions yet
                      </td>
                    </tr>
                  ) : (
                    ledger.entries.map((entry) => (
                      <tr key={entry._id} className="hover:bg-zinc-800/30 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            {entry.amount >= 0 ? (
                              <ArrowDownRight className="h-3.5 w-3.5 text-emerald-500" />
                            ) : (
                              <ArrowUpRight className="h-3.5 w-3.5 text-rose-500" />
                            )}
                            <span className="text-xs font-medium text-zinc-300">
                              {ledgerTypeLabels[entry.type] || entry.type}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span
                            className={`text-sm font-mono font-medium ${
                              entry.amount >= 0
                                ? 'text-emerald-400'
                                : 'text-rose-400'
                            }`}
                          >
                            {entry.amount >= 0 ? '+' : ''}
                            {formatCurrency(entry.amount)}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="text-xs text-zinc-500 truncate max-w-xs block">
                            {entry.description || '—'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="text-xs text-zinc-500">
                            {formatDate(entry.createdAt)}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {ledger.totalPages > 1 && (
              <div className="flex justify-between items-center px-4 py-3 border-t border-zinc-800">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setLedgerPage((p) => Math.max(1, p - 1))}
                  disabled={ledgerPage === 1}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </Button>
                <span className="text-xs text-zinc-500">
                  Page {ledgerPage} of {ledger.totalPages}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setLedgerPage((p) =>
                      Math.min(ledger.totalPages, p + 1)
                    )
                  }
                  disabled={ledgerPage === ledger.totalPages}
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </Card>
        </>
      ) : null}
    </div>
  );
}
