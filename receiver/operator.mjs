import { existsSync } from 'node:fs';
import { openStore, purge } from './store.mjs';

const [action, reference, ...extra] = process.argv.slice(2);
if (extra.length || !(action === 'list' || (action === 'purge' && !reference))) {
  console.error('Use list [reference] or purge.');
  process.exitCode = 1;
} else if (!existsSync(process.env.RECEIVER_DB)) {
  console.error('Set RECEIVER_DB to an existing receiver database.');
  process.exitCode = 1;
} else {
  const db = openStore(action === 'list');
  try {
    if (action === 'purge') {
      console.log(JSON.stringify({ deleted: purge(db) }));
    } else {
      const rows = db
        .prepare(
          'SELECT reference, acceptedAt, payload FROM enquiries WHERE ? IS NULL OR reference = ? ORDER BY acceptedAt',
        )
        .all(reference ?? null, reference ?? null);
      console.log(JSON.stringify(rows.map(row => ({ ...row, payload: JSON.parse(row.payload) }))));
    }
  } finally {
    db.close();
  }
}
