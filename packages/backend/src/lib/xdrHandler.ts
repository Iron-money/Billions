import { xdr, TransactionEnvelope } from '@stellar/stellar-sdk';

/**
 * XdrHandler — Utility wrapper around @stellar/stellar-sdk XDR decoding.
 *
 * Provides human-readable JSON representations of raw Stellar XDR blobs.
 * This is particularly useful for grant reviewers who want to inspect
 * on-chain transactions without a dedicated block explorer.
 */
export class XdrHandler {
  /**
   * Decode a base64-encoded Stellar Transaction Envelope XDR string into a
   * plain JavaScript object for JSON serialization.
   *
   * @param xdrString - Base64-encoded XDR transaction envelope
   * @returns Decoded transaction envelope as a plain object
   */
  static decodeTransactionEnvelope(xdrString: string): Record<string, unknown> {
    const envelope = TransactionEnvelope.fromXDR(xdrString, 'base64');
    return envelope.toXDR('base64') === xdrString
      ? { raw: xdrString, decoded: JSON.parse(JSON.stringify(envelope)) }
      : { decoded: JSON.parse(JSON.stringify(envelope)) };
  }

  /**
   * Decode a raw Soroban ledger entry XDR string.
   *
   * @param xdrString - Base64-encoded XDR ledger entry
   */
  static decodeLedgerEntry(xdrString: string): Record<string, unknown> {
    const entry = xdr.LedgerEntry.fromXDR(xdrString, 'base64');
    return JSON.parse(JSON.stringify(entry));
  }
}
