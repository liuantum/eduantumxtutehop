'use strict';
const { workerData: port } = require('node:worker_threads');
const { Client, types } = require('pg');
// Match the SQLite interface for JSON fields and integer IDs / paise.
types.setTypeParser(3802, value => value);
for (const oid of [20, 1700]) types.setTypeParser(oid, value => {
  const number = Number(value);
  if (!Number.isFinite(number) || Math.abs(number) > Number.MAX_SAFE_INTEGER) throw Error('Numeric value out of range');
  return number;
});
let client;
let transaction = false;
port.on('message', async ({ text, values, signal }) => {
  try {
    if (!client) {
      if (transaction) throw Error('Connection lost during transaction');
      const next = new Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 12000, statement_timeout: 30000 });
      next.on('error', () => { if (client === next) client = null; });
      await next.connect();
      client = next;
    }
    const { rows = [], rowCount } = await client.query(text, values);
    if (text.startsWith('BEGIN')) transaction = true;
    if (text === 'COMMIT' || text === 'ROLLBACK') transaction = false;
    for (const row of rows) delete row.location; // omit generated PostGIS coordinates from wildcard projections
    port.postMessage({ rows, rowCount });
  } catch (e) {
    if (text === 'ROLLBACK') {
      transaction = false;
      client?.end().catch(() => {});
      client = null;
    }
    port.postMessage({ error: e.code ? 'Database error ' + e.code : 'Database connection or query failed', code: e.code });
  } finally {
    Atomics.store(signal, 0, 1);
    Atomics.notify(signal, 0);
  }
});
