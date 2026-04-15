'use client';

import type { EscrowRecord, EscrowStatus } from '@/types/escrow';

interface EscrowListProps {
  escrows: EscrowRecord[];
  isLoading: boolean;
  walletAddress: string;
  onRefresh: () => void;
}

const STATUS_CONFIG: Record<EscrowStatus, { label: string; badge: string; dot: string }> = {
  pending:  { label: 'Pending',  badge: 'badge-pending',  dot: '#fbbf24' },
  funded:   { label: 'Funded',   badge: 'badge-funded',   dot: '#4ade80' },
  released: { label: 'Released', badge: 'badge-released', dot: '#60a5fa' },
  refunded: { label: 'Refunded', badge: 'badge-refunded', dot: '#a78bfa' },
  disputed: { label: 'Disputed', badge: 'badge-disputed', dot: '#f87171' },
};

function truncate(addr: string) {
  if (!addr || addr.length < 12) return addr;
  return `${addr.slice(0, 8)}…${addr.slice(-8)}`;
}

function RoleTag({ role, walletAddress, buyer, seller, arbiter }: {
  role?: string;
  walletAddress: string;
  buyer: string;
  seller: string;
  arbiter: string;
}) {
  let display = '';
  let color = 'var(--text-muted)';
  if (walletAddress === buyer)   { display = 'You (Buyer)';   color = '#60a5fa'; }
  if (walletAddress === seller)  { display = 'You (Seller)';  color = '#f59e0b'; }
  if (walletAddress === arbiter) { display = 'You (Arbiter)'; color = '#a78bfa'; }

  if (!display) return null;
  return (
    <span className="text-xs font-bold" style={{ color }}>
      {display}
    </span>
  );
}

export function EscrowList({ escrows, isLoading, walletAddress, onRefresh }: EscrowListProps) {
  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 animate-fade-in">
        <div className="w-10 h-10 border-2 border-t-blue-400 rounded-full animate-spin mb-4"
             style={{ borderColor: 'var(--border-subtle)', borderTopColor: 'var(--accent-blue)' }} />
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Fetching your escrows…</p>
      </div>
    );
  }

  if (escrows.length === 0) {
    return (
      <div className="glass-card p-12 text-center animate-fade-in">
        <div className="text-5xl mb-4">🤝</div>
        <h3 className="text-lg font-bold mb-2" style={{ color: 'var(--text-primary)' }}>
          No Escrows Found
        </h3>
        <p className="text-sm mb-6" style={{ color: 'var(--text-secondary)' }}>
          You have no active escrow agreements. Create your first one to get started.
        </p>
        <button className="btn-secondary text-sm" onClick={onRefresh}>
          Refresh
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex items-center justify-between mb-2">
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          Showing {escrows.length} escrow{escrows.length !== 1 ? 's' : ''}
        </p>
        <button className="btn-secondary text-xs px-3 py-1.5" onClick={onRefresh}>
          ↺ Refresh
        </button>
      </div>

      {escrows.map((escrow, i) => {
        const cfg = STATUS_CONFIG[escrow.status] ?? STATUS_CONFIG.pending;
        return (
          <article
            key={escrow.id}
            id={`escrow-card-${escrow.id}`}
            className="glass-card p-5 animate-slide-up"
            style={{ animationDelay: `${i * 60}ms` }}
          >
            {/* Row 1: ID + Status + Role */}
            <div className="flex items-center gap-3 flex-wrap mb-4">
              <span className="font-mono text-xs font-bold px-2 py-1 rounded-lg"
                    style={{ background: 'rgba(255,255,255,0.05)', color: 'var(--text-muted)' }}>
                #{escrow.escrowId}
              </span>
              <span className={`status-badge ${cfg.badge}`}>
                <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: cfg.dot }} />
                {cfg.label}
              </span>
              <RoleTag
                walletAddress={walletAddress}
                buyer={escrow.buyer}
                seller={escrow.seller}
                arbiter={escrow.arbiter}
              />
              <span className="ml-auto text-xs" style={{ color: 'var(--text-muted)' }}>
                {new Date(escrow.createdAt).toLocaleDateString()}
              </span>
            </div>

            {/* Row 2: Parties */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
              {[
                { label: 'Buyer', address: escrow.buyer },
                { label: 'Seller', address: escrow.seller },
                { label: 'Arbiter', address: escrow.arbiter },
              ].map(({ label, address }) => (
                <div key={label}>
                  <p className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>{label}</p>
                  <span className="address-pill font-mono">{truncate(address)}</span>
                </div>
              ))}
            </div>

            {/* Row 3: Amount + Token + Tx */}
            <div className="flex flex-wrap items-center gap-4 pt-4 border-t divider">
              <div>
                <p className="text-xs mb-0.5" style={{ color: 'var(--text-muted)' }}>Amount</p>
                <p className="font-bold text-sm" style={{ color: 'var(--accent-gold)' }}>
                  {Number(escrow.amount).toLocaleString()} stroops
                </p>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs mb-0.5" style={{ color: 'var(--text-muted)' }}>Tx Hash</p>
                <a
                  href={`https://stellar.expert/explorer/testnet/tx/${escrow.txHash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-xs hover:underline"
                  style={{ color: 'var(--accent-blue)' }}
                >
                  {truncate(escrow.txHash)}
                </a>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
