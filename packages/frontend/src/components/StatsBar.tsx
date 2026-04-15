'use client';

interface StatsBarProps {
  stats: {
    total: number;
    funded: number;
    pending: number;
    disputed: number;
  };
  className?: string;
}

const statItems = [
  { key: 'total' as const, label: 'Total Escrows', icon: '📋', color: '#60a5fa' },
  { key: 'funded' as const, label: 'Active (Funded)', icon: '✅', color: '#4ade80' },
  { key: 'pending' as const, label: 'Awaiting Deposit', icon: '⏳', color: '#fbbf24' },
  { key: 'disputed' as const, label: 'In Dispute', icon: '⚠️', color: '#f87171' },
];

export function StatsBar({ stats, className = '' }: StatsBarProps) {
  return (
    <div className={`grid grid-cols-2 sm:grid-cols-4 gap-3 ${className}`}>
      {statItems.map((item) => (
        <div key={item.key} className="glass-card p-4">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-base">{item.icon}</span>
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {item.label}
            </span>
          </div>
          <p
            className="text-2xl font-black tabular-nums"
            style={{ color: item.color }}
          >
            {stats[item.key]}
          </p>
        </div>
      ))}
    </div>
  );
}
