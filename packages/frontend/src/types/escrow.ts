export type EscrowStatus = 'pending' | 'funded' | 'released' | 'refunded' | 'disputed';

export interface EscrowRecord {
  id: string;
  contractId: string;
  escrowId: number;
  buyer: string;
  seller: string;
  arbiter: string;
  tokenAddress: string;
  amount: string;
  status: EscrowStatus;
  txHash: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateEscrowPayload {
  contractId: string;
  escrowId: number;
  buyer: string;
  seller: string;
  arbiter: string;
  tokenAddress: string;
  amount: string;
  txHash: string;
  status: EscrowStatus;
}
