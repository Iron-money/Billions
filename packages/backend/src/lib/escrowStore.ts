import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import type { EscrowRecord, EscrowStatus, CreateEscrowBody } from '../types/escrow.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * EscrowStore — A lightweight JSON file-backed data store.
 *
 * This is intentionally simple so that grant reviewers can inspect the data
 * without needing a database server. The JSON file is created from the seed on
 * first run and persisted across restarts.
 *
 * In a production deployment, replace this with Postgres or another persistent
 * store. The interface is designed to make migration trivial — swap this class
 * without touching the route handlers.
 */
export class EscrowStore {
  private readonly filePath: string;
  private readonly seedPath: string;

  constructor() {
    this.filePath = path.resolve(__dirname, '../data/escrows.json');
    this.seedPath = path.resolve(__dirname, '../data/escrows.seed.json');
    this._ensureFile();
  }

  // ── Private helpers ────────────────────────────────────────────────────────

  private _ensureFile(): void {
    if (!fs.existsSync(this.filePath)) {
      // Bootstrap from seed file on first run
      const seed = fs.existsSync(this.seedPath)
        ? fs.readFileSync(this.seedPath, 'utf-8')
        : '[]';
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      fs.writeFileSync(this.filePath, seed, 'utf-8');
    }
  }

  private _read(): EscrowRecord[] {
    const raw = fs.readFileSync(this.filePath, 'utf-8');
    return JSON.parse(raw) as EscrowRecord[];
  }

  private _write(records: EscrowRecord[]): void {
    fs.writeFileSync(this.filePath, JSON.stringify(records, null, 2), 'utf-8');
  }

  // ── Public API ─────────────────────────────────────────────────────────────

  /** Return all escrow records */
  all(): EscrowRecord[] {
    return this._read();
  }

  /** Find a single record by its internal UUID */
  findById(id: string): EscrowRecord | undefined {
    return this._read().find((e) => e.id === id);
  }

  /** Find all records that match a given status */
  findByStatus(status: EscrowStatus): EscrowRecord[] {
    return this._read().filter((e) => e.status === status);
  }

  /**
   * Find all PENDING escrows in which the given public key participates
   * (as buyer, seller, or arbiter).
   */
  findPendingByParty(publicKey: string): EscrowRecord[] {
    return this._read().filter(
      (e) =>
        (e.buyer === publicKey || e.seller === publicKey || e.arbiter === publicKey) &&
        (e.status === 'pending' || e.status === 'funded')
    );
  }

  /** Create and persist a new escrow record */
  create(data: CreateEscrowBody): EscrowRecord {
    const records = this._read();
    const now = new Date().toISOString();

    const newRecord: EscrowRecord = {
      id: crypto.randomUUID(),
      ...data,
      createdAt: now,
      updatedAt: now,
    };

    records.push(newRecord);
    this._write(records);
    return newRecord;
  }

  /** Update the status of an existing escrow record */
  updateStatus(id: string, status: EscrowStatus, txHash: string): EscrowRecord | undefined {
    const records = this._read();
    const idx = records.findIndex((e) => e.id === id);
    if (idx === -1) return undefined;

    records[idx] = {
      ...records[idx],
      status,
      txHash,
      updatedAt: new Date().toISOString(),
    };

    this._write(records);
    return records[idx];
  }
}
