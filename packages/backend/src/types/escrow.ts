/**
 * Shared TypeScript types for the Billions Escrow backend.
 */

export type EscrowStatus = 'pending' | 'funded' | 'released' | 'refunded' | 'disputed';

export interface EscrowRecord {
  /** Internal UUID assigned by the backend */
  id: string;
  /** On-chain contract address */
  contractId: string;
  /** On-chain escrow ID returned by initialize() */
  escrowId: number;
  /** Buyer Stellar public key */
  buyer: string;
  /** Seller Stellar public key */
  seller: string;
  /** Arbiter Stellar public key */
  arbiter: string;
  /** SAC token contract address */
  tokenAddress: string;
  /** Amount in token's smallest unit (stored as string to avoid precision loss) */
  amount: string;
  /** Escrow lifecycle status */
  status: EscrowStatus;
  /** Transaction hash of the most recent relevant on-chain action */
  txHash: string;
  /** ISO-8601 timestamp when this record was created */
  createdAt: string;
  /** ISO-8601 timestamp of the last status update */
  updatedAt: string;
}

export type CreateEscrowBody = Omit<EscrowRecord, 'id' | 'createdAt' | 'updatedAt'>;
