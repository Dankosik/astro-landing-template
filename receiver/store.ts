import { randomUUID } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { DatabaseSync, type SQLOutputValue } from 'node:sqlite';
import { type Acceptance, type Enquiry, isUuid, sameEnquiry } from './enquiry.ts';

const retention = 30 * 24 * 60 * 60 * 1000;

export function openStore(readOnly = false) {
  const file = process.env.RECEIVER_DB;
  if (!file || !isAbsolute(file)) throw new Error('RECEIVER_DB must be an absolute file path');
  process.umask(0o077);
  const db = new DatabaseSync(file, { readOnly, timeout: 500 });
  if (!readOnly) {
    db.exec(`
      PRAGMA journal_mode = DELETE;
      PRAGMA synchronous = EXTRA;
      CREATE TABLE IF NOT EXISTS enquiries (
        reference TEXT PRIMARY KEY,
        acceptedAt INTEGER NOT NULL,
        intent TEXT UNIQUE,
        payload TEXT NOT NULL
      ) STRICT;
    `);
  }
  return db;
}

export function purge(db: DatabaseSync) {
  return db.prepare('DELETE FROM enquiries WHERE acceptedAt <= ?').run(Date.now() - retention).changes;
}

// Read historical data without reapplying today's campaign policy.
function isStoredEnquiry(value: unknown): value is Enquiry {
  return (
    typeof value === 'object' &&
    value !== null &&
    'email' in value &&
    'message' in value &&
    Object.values(value).every(field => typeof field === 'string')
  );
}

export function readRecord(row: Record<string, SQLOutputValue>) {
  const { reference, acceptedAt, payload } = row;
  if (
    !isUuid(reference) ||
    typeof acceptedAt !== 'number' ||
    !Number.isSafeInteger(acceptedAt) ||
    typeof payload !== 'string'
  ) {
    throw new Error('Invalid enquiry record');
  }
  let saved: unknown;
  try {
    saved = JSON.parse(payload);
  } catch {
    // A JSON syntax error can contain part of the stored enquiry.
    throw new Error('Invalid enquiry payload');
  }
  if (!isStoredEnquiry(saved)) throw new Error('Invalid enquiry payload');
  return { reference, acceptedAt, payload: saved };
}

// One database per product and form. Both languages share the same operation.
export function save(db: DatabaseSync, intent: string | null, payload: Enquiry): Acceptance | null {
  db.exec('BEGIN IMMEDIATE');
  try {
    const now = Date.now();
    const row =
      intent &&
      db.prepare('SELECT reference, acceptedAt, payload FROM enquiries WHERE intent = ?').get(intent);
    const prior = row && readRecord(row);
    if (prior && prior.acceptedAt > now - retention) {
      db.exec('COMMIT');
      if (!sameEnquiry(prior.payload, payload)) return null;
      return { status: 'accepted', reference: prior.reference, replayed: true };
    }

    // Expiring a key must not destroy an operator's copy of the old enquiry.
    if (prior) db.prepare('UPDATE enquiries SET intent = NULL WHERE intent = ?').run(intent);
    const reference = randomUUID();
    db.prepare('INSERT INTO enquiries (reference, acceptedAt, intent, payload) VALUES (?, ?, ?, ?)').run(
      reference,
      now,
      intent,
      JSON.stringify(payload),
    );
    db.exec('COMMIT');
    return { status: 'accepted', reference, replayed: false };
  } finally {
    if (db.isTransaction) db.exec('ROLLBACK');
  }
}
