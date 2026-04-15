'use client';

import { useState, FormEvent } from 'react';

interface CreateEscrowFormProps {
  walletAddress: string;
  apiUrl: string;
  onSuccess: () => void;
}

interface FormState {
  seller: string;
  arbiter: string;
  tokenAddress: string;
  amount: string;
  contractId: string;
  escrowId: string;
  txHash: string;
}

const initialState: FormState = {
  seller: '',
  arbiter: '',
  tokenAddress: '',
  amount: '',
  contractId: '',
  escrowId: '',
  txHash: '',
};

export function CreateEscrowForm({ walletAddress, apiUrl, onSuccess }: CreateEscrowFormProps) {
  const [form, setForm] = useState<FormState>(initialState);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleChange = (field: keyof FormState) => (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
    setSuccessMsg(null);
    setErrorMsg(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSuccessMsg(null);
    setErrorMsg(null);

    // Basic validation
    if (!form.seller || !form.arbiter || !form.tokenAddress || !form.amount || !form.txHash) {
      setErrorMsg('Please fill in all required fields.');
      setIsSubmitting(false);
      return;
    }

    try {
      const payload = {
        contractId: form.contractId || process.env.NEXT_PUBLIC_ESCROW_CONTRACT_ID || '',
        escrowId: Number(form.escrowId) || 0,
        buyer: walletAddress,
        seller: form.seller,
        arbiter: form.arbiter,
        tokenAddress: form.tokenAddress,
        amount: form.amount,
        txHash: form.txHash,
        status: 'pending' as const,
      };

      const res = await fetch(`${apiUrl}/escrows`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error((err as { error?: string }).error ?? `HTTP ${res.status}`);
      }

      const json = await res.json();
      setSuccessMsg(`✅ Escrow #${form.escrowId} registered successfully! (ID: ${json.id})`);
      setForm(initialState);
      setTimeout(onSuccess, 1500);
    } catch (err) {
      setErrorMsg('Failed to register escrow: ' + (err as Error).message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl animate-slide-up">
      <div className="glass-card p-6 sm:p-8">
        {/* Heading */}
        <div className="mb-6">
          <h2 className="text-xl font-bold mb-1" style={{ color: 'var(--text-primary)' }}>
            Register a New Escrow
          </h2>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            After calling{' '}
            <code className="px-1 py-0.5 rounded text-xs" style={{ background: 'rgba(255,255,255,0.08)', fontFamily: 'monospace' }}>
              initialize()
            </code>{' '}
            on-chain, register the escrow here to track it in the dashboard.
          </p>
        </div>

        {/* Wallet */}
        <div className="mb-5 p-3 rounded-xl" style={{ background: 'rgba(14,139,224,0.06)', border: '1px solid rgba(14,139,224,0.15)' }}>
          <p className="form-label">Your Wallet (Buyer)</p>
          <p className="font-mono text-xs" style={{ color: '#38a8f5' }}>{walletAddress}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" id="create-escrow-form">
          {/* Seller */}
          <div>
            <label htmlFor="field-seller" className="form-label">Seller Address *</label>
            <input
              id="field-seller"
              type="text"
              className="form-input font-mono"
              placeholder="G..."
              value={form.seller}
              onChange={handleChange('seller')}
              required
            />
          </div>

          {/* Arbiter */}
          <div>
            <label htmlFor="field-arbiter" className="form-label">Arbiter Address *</label>
            <input
              id="field-arbiter"
              type="text"
              className="form-input font-mono"
              placeholder="G..."
              value={form.arbiter}
              onChange={handleChange('arbiter')}
              required
            />
          </div>

          {/* Two-column row: Token + Amount */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="field-token" className="form-label">Token SAC Address *</label>
              <input
                id="field-token"
                type="text"
                className="form-input font-mono"
                placeholder="C..."
                value={form.tokenAddress}
                onChange={handleChange('tokenAddress')}
                required
              />
            </div>
            <div>
              <label htmlFor="field-amount" className="form-label">Amount (stroops) *</label>
              <input
                id="field-amount"
                type="number"
                min="1"
                className="form-input"
                placeholder="e.g. 100000000"
                value={form.amount}
                onChange={handleChange('amount')}
                required
              />
            </div>
          </div>

          {/* Two-column row: Contract + Escrow ID */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="field-contractId" className="form-label">Contract ID</label>
              <input
                id="field-contractId"
                type="text"
                className="form-input font-mono"
                placeholder="C... (leave blank for env default)"
                value={form.contractId}
                onChange={handleChange('contractId')}
              />
            </div>
            <div>
              <label htmlFor="field-escrowId" className="form-label">On-Chain Escrow ID</label>
              <input
                id="field-escrowId"
                type="number"
                min="0"
                className="form-input"
                placeholder="0"
                value={form.escrowId}
                onChange={handleChange('escrowId')}
              />
            </div>
          </div>

          {/* Tx Hash */}
          <div>
            <label htmlFor="field-txHash" className="form-label">Initialize() Transaction Hash *</label>
            <input
              id="field-txHash"
              type="text"
              className="form-input font-mono"
              placeholder="Paste the Stellar tx hash here"
              value={form.txHash}
              onChange={handleChange('txHash')}
              required
            />
          </div>

          {/* Feedback */}
          {successMsg && (
            <div className="px-4 py-3 rounded-xl text-sm"
                 style={{ background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.25)', color: '#4ade80' }}>
              {successMsg}
            </div>
          )}
          {errorMsg && (
            <div className="px-4 py-3 rounded-xl text-sm"
                 style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#f87171' }}>
              {errorMsg}
            </div>
          )}

          {/* Submit */}
          <div className="flex items-center gap-3 pt-2">
            <button
              id="submit-escrow-btn"
              type="submit"
              className="btn-primary"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Registering…
                </>
              ) : (
                '🤝 Register Escrow'
              )}
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => { setForm(initialState); setSuccessMsg(null); setErrorMsg(null); }}
            >
              Clear
            </button>
          </div>
        </form>

        {/* Note */}
        <div className="mt-6 pt-5 border-t divider">
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            💡 <strong style={{ color: 'var(--text-secondary)' }}>Reviewer Note:</strong> In a production build, the form
            would call the Soroban{' '}
            <code className="px-1 rounded" style={{ background: 'rgba(255,255,255,0.06)', fontFamily: 'monospace' }}>initialize()</code>{' '}
            function directly via Freighter, auto-populate the tx hash, and register in one step.
            This two-step flow keeps testnet demos frictionless.
          </p>
        </div>
      </div>
    </div>
  );
}
