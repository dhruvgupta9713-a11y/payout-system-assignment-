'use client';

import { useState, useEffect, useCallback } from 'react';
import { getUsers, getUserBalance, createWithdrawal } from '@/lib/api';
import { formatCurrency, getTimeRemaining } from '@/lib/utils';
import { useToast } from './Toast';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Wallet, Clock, AlertTriangle, Banknote, Loader2 } from 'lucide-react';

export default function WithdrawalForm() {
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [balance, setBalance] = useState(null);
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [countdown, setCountdown] = useState(null);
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
        toast.error('Failed to load users');
      }
    };
    loadUsers();
  }, [toast]);

  const fetchBalance = useCallback(async () => {
    if (!selectedUser) return;
    try {
      setLoading(true);
      const data = await getUserBalance(selectedUser);
      setBalance(data.data);

      if (data.data.lastWithdrawalAt) {
        const retryAfter = new Date(
          new Date(data.data.lastWithdrawalAt).getTime() + 24 * 60 * 60 * 1000
        );
        const remaining = getTimeRemaining(retryAfter);
        setCountdown(remaining.isExpired ? null : retryAfter);
      } else {
        setCountdown(null);
      }
    } catch (err) {
      toast.error('Failed to load balance');
    } finally {
      setLoading(false);
    }
  }, [selectedUser, toast]);

  useEffect(() => {
    fetchBalance();
  }, [fetchBalance]);

  // Countdown timer
  const [countdownText, setCountdownText] = useState('');
  useEffect(() => {
    if (!countdown) {
      setCountdownText('');
      return;
    }

    const interval = setInterval(() => {
      const remaining = getTimeRemaining(countdown);
      if (remaining.isExpired) {
        setCountdown(null);
        setCountdownText('');
      } else {
        setCountdownText(remaining.text);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [countdown]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const amountPaise = parseInt(amount, 10);
    if (!amountPaise || amountPaise <= 0) {
      toast.error('Enter a valid amount in paise');
      return;
    }

    try {
      setSubmitting(true);
      await createWithdrawal({
        userId: selectedUser,
        amount: amountPaise,
      });
      toast.success(`Withdrawal of ${formatCurrency(amountPaise)} requested!`);
      setAmount('');
      fetchBalance();
    } catch (err) {
      if (err.status === 429) {
        toast.warning('Withdrawal restricted: wait 24 hours between withdrawals');
        fetchBalance();
      } else {
        toast.error(err.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const isDisabled = !!countdown || submitting || loading;
  const maxAmount = balance?.withdrawableBalancePaise || 0;

  return (
    <div>
      <h2 className="text-2xl font-bold text-white mb-6">Request Withdrawal</h2>

      <div className="max-w-lg space-y-5">
        {/* User Selector */}
        <div>
          <Label htmlFor="user-select" className="mb-2 block">Select User</Label>
          <select
            id="user-select"
            value={selectedUser || ''}
            onChange={(e) => {
              setSelectedUser(e.target.value);
              setAmount('');
            }}
            className="w-full px-4 py-2.5 bg-zinc-800/80 border border-zinc-700 rounded-lg text-sm text-zinc-200 focus:outline-none focus:border-violet-500 transition-colors"
          >
            {users.map((u) => (
              <option key={u._id} value={u._id}>
                {u.name} ({u.email})
              </option>
            ))}
          </select>
        </div>

        {/* Balance Display */}
        {balance && (
          <Card className={maxAmount > 0 ? 'border-emerald-500/20' : 'border-rose-500/20'}>
            <CardContent className="p-4">
              <div className="flex justify-between items-center">
                <span className="flex items-center gap-2 text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                  <Wallet className="h-4 w-4" />
                  Available Balance
                </span>
                <span
                  className={`text-xl font-bold font-mono ${
                    maxAmount > 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {formatCurrency(maxAmount)}
                </span>
              </div>
            </CardContent>
          </Card>
        )}

        {/* 24hr Countdown Warning */}
        {countdown && (
          <Card className="border-amber-500/30 bg-amber-950/20">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-1">
                <AlertTriangle className="h-4 w-4 text-amber-400" />
                <span className="text-amber-400 text-sm font-semibold">
                  Withdrawal Restricted
                </span>
              </div>
              <p className="text-amber-200/70 text-xs">
                You can withdraw again in{' '}
                <span className="font-mono font-bold text-amber-300">
                  {countdownText}
                </span>
              </p>
            </CardContent>
          </Card>
        )}

        {/* Amount Input */}
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <Label htmlFor="amount-input" className="mb-2 block">Amount (in paise)</Label>
            <div className="relative">
              <Input
                id="amount-input"
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="e.g. 10000 for ₹100"
                disabled={isDisabled}
                min="1"
                max={maxAmount}
              />
              {amount && (
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-zinc-500">
                  = {formatCurrency(parseInt(amount, 10) || 0)}
                </span>
              )}
            </div>
            {amount && parseInt(amount, 10) > maxAmount && (
              <p className="text-rose-400 text-xs mt-1">
                Exceeds available balance
              </p>
            )}
          </div>

          {/* Quick Amount Buttons */}
          {maxAmount > 0 && (
            <div className="flex flex-wrap gap-2">
              {[25, 50, 75, 100].map((pct) => {
                const val = Math.floor(maxAmount * (pct / 100));
                if (val <= 0) return null;
                return (
                  <Button
                    key={pct}
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setAmount(val.toString())}
                    disabled={isDisabled}
                  >
                    {pct}% ({formatCurrency(val)})
                  </Button>
                );
              })}
            </div>
          )}

          <Button
            type="submit"
            className="w-full"
            size="lg"
            disabled={
              isDisabled ||
              !amount ||
              parseInt(amount, 10) <= 0 ||
              parseInt(amount, 10) > maxAmount
            }
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Banknote className="h-4 w-4" />
            )}
            {countdown ? 'Withdrawal Restricted' : 'Request Withdrawal'}
          </Button>
        </form>
      </div>
    </div>
  );
}
