'use client';

import { useState, useEffect } from 'react';
import { ToastProvider } from '@/components/Toast';
import SalesTable from '@/components/SalesTable';
import UserBalance from '@/components/UserBalance';
import WithdrawalForm from '@/components/WithdrawalForm';
import { checkHealth } from '@/lib/api';

const tabs = [
  { id: 'sales', label: 'Sales', icon: '📊' },
  { id: 'balance', label: 'Balance & Ledger', icon: '💰' },
  { id: 'withdraw', label: 'Withdrawal', icon: '🏦' },
];

export default function Home() {
  const [activeTab, setActiveTab] = useState('sales');
  const [healthStatus, setHealthStatus] = useState(null);

  useEffect(() => {
    const check = async () => {
      try {
        const data = await checkHealth();
        setHealthStatus(data.status);
      } catch {
        setHealthStatus('offline');
      }
    };
    check();
    const interval = setInterval(check, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <ToastProvider>
      <div className="min-h-screen bg-zinc-950">
        {/* Header */}
        <header className="border-b border-zinc-800/50 bg-zinc-950/80 backdrop-blur-xl sticky top-0 z-40">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between h-16">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-gradient-to-br from-violet-500 to-indigo-600 rounded-lg flex items-center justify-center shadow-lg shadow-violet-500/25">
                  <span className="text-white text-sm font-bold">₹</span>
                </div>
                <div>
                  <h1 className="text-base font-bold text-white tracking-tight">
                    Payout Manager
                  </h1>
                  <p className="text-[10px] text-zinc-500 uppercase tracking-widest">
                    Affiliate Sales
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${
                    healthStatus === 'healthy'
                      ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                      : healthStatus === 'offline'
                      ? 'bg-rose-500/10 text-rose-400 border-rose-500/30'
                      : 'bg-zinc-500/10 text-zinc-400 border-zinc-500/30'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      healthStatus === 'healthy'
                        ? 'bg-emerald-400'
                        : healthStatus === 'offline'
                        ? 'bg-rose-400'
                        : 'bg-zinc-400 animate-pulse'
                    }`}
                  />
                  {healthStatus === 'healthy'
                    ? 'API Online'
                    : healthStatus === 'offline'
                    ? 'API Offline'
                    : 'Checking...'}
                </span>
              </div>
            </div>
          </div>
        </header>

        {/* Navigation Tabs */}
        <div className="border-b border-zinc-800/50 bg-zinc-950/50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <nav className="flex gap-1 -mb-px">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-4 py-3 text-sm font-medium transition-all duration-200 border-b-2 flex items-center gap-2 ${
                    activeTab === tab.id
                      ? 'border-violet-500 text-white'
                      : 'border-transparent text-zinc-500 hover:text-zinc-300 hover:border-zinc-700'
                  }`}
                >
                  <span>{tab.icon}</span>
                  {tab.label}
                </button>
              ))}
            </nav>
          </div>
        </div>

        {/* Main Content */}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="animate-fade-in" key={activeTab}>
            {activeTab === 'sales' && <SalesTable />}
            {activeTab === 'balance' && <UserBalance />}
            {activeTab === 'withdraw' && <WithdrawalForm />}
          </div>
        </main>

        {/* Footer */}
        <footer className="border-t border-zinc-800/30 mt-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <p className="text-center text-zinc-600 text-xs">
              User Payout Management System • Built with Next.js + Express.js + MongoDB
            </p>
          </div>
        </footer>
      </div>
    </ToastProvider>
  );
}
