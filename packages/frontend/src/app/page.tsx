'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  isConnected,
  requestAccess,
} from '@stellar/freighter-api';
import { WalletHeader } from '@/components/WalletHeader';
import { EscrowList } from '@/components/EscrowList';
import { CreateEscrowForm } from '@/components/CreateEscrowForm';
import { StatsBar } from '@/components/StatsBar';
import type { EscrowRecord } from '@/types/escrow';

export default function DashboardPage() {
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [isWalletConnecting, setIsWalletConnecting] = useState(false);
  const [escrows, setEscrows] = useState<EscrowRecord[]>([]);
  const [isLoadingEscrows, setIsLoadingEscrows] = useState(false);
  const [activeTab, setActiveTab] = useState<'active' | 'create'>('active');
  const [error, setError] = useState<string | null>(null);

  const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api/v1';

  // ── Connect Freighter wallet ──────────────────────────────────────────────
  const connectWallet = useCallback(async () => {
    setIsWalletConnecting(true);
    setError(null);
    try {
      const connected = await isConnected();
      if (!connected) {
        setError('Freighter wallet is not installed. Please install the Freighter browser extension.');
        return;
      }
      const pub = await requestAccess();
      if (pub.error) {
        throw new Error(pub.error);
      }
      setWalletAddress(pub.address);
    } catch (err) {
      setError('Failed to connect wallet: ' + (err as Error).message);
    } finally {
      setIsWalletConnecting(false);
    }
  }, []);

  // ── Fetch escrows for connected wallet ───────────────────────────────────
  const fetchEscrows = useCallback(async (publicKey: string) => {
    setIsLoadingEscrows(true);
    try {
      const res = await fetch(`${API_URL}/escrows/party/${publicKey}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      setEscrows(json.data ?? []);
    } catch (err) {
      console.error('Failed to fetch escrows:', err);
      setEscrows([]);
    } finally {
      setIsLoadingEscrows(false);
    }
  }, [API_URL]);

  // Refresh escrows on wallet connect
  useEffect(() => {
    if (walletAddress) {
      fetchEscrows(walletAddress);
    }
  }, [walletAddress, fetchEscrows]);

  const handleEscrowCreated = () => {
    if (walletAddress) {
      fetchEscrows(walletAddress);
      setActiveTab('active');
    }
  };

  // ── Stats ─────────────────────────────────────────────────────────────────
  const stats = {
    total: escrows.length,
    funded: escrows.filter((e) => e.status === 'funded').length,
    pending: escrows.filter((e) => e.status === 'pending').length,
    disputed: escrows.filter((e) => e.status === 'disputed').length,
  };

  // ── Tabs ──────────────────────────────────────────────────────────────────
  const tabs = [
    { id: 'active' as const, label: 'Active Escrows', count: stats.total },
    { id: 'create' as const, label: 'Create New Escrow' },
  ];

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg-primary)' }}>
      {/* Ambient glow */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{ background: 'var(--bg-glow-blue, radial-gradient(ellipse at 50% -20%, rgba(14,139,224,0.12), transparent 70%))' }}
      />

      {/* ── Header ────────────────────────────────────────────────────────── */}
      <WalletHeader
        walletAddress={walletAddress}
        isConnecting={isWalletConnecting}
        onConnect={connectWallet}
      />

      {/* ── Main Content ───────────────────────────────────────────────────── */}
      <main className="relative max-w-6xl mx-auto px-4 py-8 sm:px-6 lg:px-8">

        {/* Error Banner */}
        {error && (
          <div className="mb-6 px-4 py-3 rounded-xl text-sm animate-slide-up"
               style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#f87171' }}>
            ⚠ {error}
          </div>
        )}

        {/* Hero Section */}
        <div className="mb-8 animate-fade-in">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
            <span className="text-xs font-semibold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>
              Stellar Testnet
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight" style={{ color: 'var(--text-primary)' }}>
            Billions{' '}
            <span style={{ background: 'linear-gradient(135deg, #0e8be0, #38a8f5)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              Escrow
            </span>
          </h1>
          <p className="mt-2 text-base" style={{ color: 'var(--text-secondary)' }}>
            Trustless, on-chain escrow powered by Soroban smart contracts.
          </p>
        </div>

        {/* Wallet connect prompt */}
        {!walletAddress && (
          <div className="glass-card p-10 text-center animate-slide-up mb-8"
               style={{ background: 'linear-gradient(145deg, rgba(14,139,224,0.08), rgba(14,139,224,0.02))' }}>
            <div className="w-16 h-16 mx-auto mb-5 rounded-2xl flex items-center justify-center"
                 style={{ background: 'linear-gradient(135deg, rgba(14,139,224,0.2), rgba(14,139,224,0.05))', border: '1px solid rgba(14,139,224,0.2)' }}>
              <span className="text-3xl">🔐</span>
            </div>
            <h2 className="text-xl font-bold mb-2" style={{ color: 'var(--text-primary)' }}>
              Connect Your Wallet
            </h2>
            <p className="mb-6 text-sm max-w-sm mx-auto" style={{ color: 'var(--text-secondary)' }}>
              Connect your Freighter wallet to view and manage your escrow agreements.
            </p>
            <button
              id="connect-wallet-btn"
              className="btn-primary"
              onClick={connectWallet}
              disabled={isWalletConnecting}
            >
              {isWalletConnecting ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Connecting…
                </>
              ) : (
                '⚡ Connect Freighter'
              )}
            </button>
          </div>
        )}

        {/* Connected state */}
        {walletAddress && (
          <>
            {/* Stats Bar */}
            <StatsBar stats={stats} className="mb-6 animate-slide-up" />

            {/* Tab Navigation */}
            <div className="flex items-center gap-1 p-1 mb-6 rounded-xl w-fit"
                 style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-subtle)' }}>
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  id={`tab-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-200 ${
                    activeTab === tab.id
                      ? 'text-white shadow-md'
                      : 'hover:text-white'
                  }`}
                  style={
                    activeTab === tab.id
                      ? { background: 'linear-gradient(135deg, #0e8be0, #026cbf)', color: '#fff' }
                      : { color: 'var(--text-muted)' }
                  }
                >
                  {tab.label}
                  {tab.count !== undefined && (
                    <span className={`px-1.5 py-0.5 rounded-full text-xs ${
                      activeTab === tab.id ? 'bg-white/20' : 'bg-white/10'
                    }`}>
                      {tab.count}
                    </span>
                  )}
                </button>
              ))}
            </div>

            {/* Tab Content */}
            {activeTab === 'active' && (
              <EscrowList
                escrows={escrows}
                isLoading={isLoadingEscrows}
                walletAddress={walletAddress}
                onRefresh={() => fetchEscrows(walletAddress)}
              />
            )}

            {activeTab === 'create' && (
              <CreateEscrowForm
                walletAddress={walletAddress}
                apiUrl={API_URL}
                onSuccess={handleEscrowCreated}
              />
            )}
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="mt-16 border-t py-8 text-center text-xs"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
        <p>
          Billions by{' '}
          <a href="https://github.com/iron-money/Billions" target="_blank" rel="noopener noreferrer"
             className="hover:underline" style={{ color: 'var(--accent-blue)' }}>
            iron-money
          </a>{' '}
          · Built for Drips Wave 4 · Stellar Testnet
        </p>
      </footer>
    </div>
  );
}
