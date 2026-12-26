import { randomUUID } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { sameEnquiry } from './enquiry.mjs';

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

export function purge(db) {
  return db.prepare('DELETE FROM enquiries WHERE acceptedAt <= ?').run(Date.now() - retention).changes;
}

// One database per product and form. Both languages share the same operation.
export function save(db, intent, payload) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const now = Date.now();
    const prior = intent && db.prepare('SELECT * FROM enquiries WHERE intent = ?').get(intent);
    if (prior && prior.acceptedAt > now - retention) {
      db.exec('COMMIT');
      if (!sameEnquiry(JSON.parse(prior.payload), payload)) return null;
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
