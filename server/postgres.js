'use strict';
// Existing route transactions use synchronous callbacks. Keep their statements
// on one connection, separate from the main thread's event loop.
const { Worker, MessageChannel, receiveMessageOnPort } = require('node:worker_threads');
const fs = require('node:fs');
const path = require('node:path');

function translate(sql) {
  let n = 0;
  let text = sql.trim()
    .replace(/unixepoch\(\)/gi, 'floor(extract(epoch from now()))::bigint')
    .replaceAll("date('now')", "to_char(now() at time zone 'UTC','YYYY-MM-DD')")
    .replaceAll("date('now','-30 day')", "to_char(now() - interval '30 days','YYYY-MM-DD')")
    .replaceAll("date(created_at + 19800, 'unixepoch')", "to_char(to_timestamp(created_at) at time zone 'Asia/Kolkata','YYYY-MM-DD')")
    .replace(/(referral_code|code) = \? COLLATE NOCASE/gi, 'lower($1) = lower(?)')
    .replace('ref_id IS ?', 'ref_id IS NOT DISTINCT FROM ?')
    .replace('staff_permissions LIKE', 'staff_permissions::text LIKE')
    .replace(/\bLIKE\b/g, 'ILIKE')
    .replace(/'(?:''|[^'])*'|\?/g, token => token === '?' ? '$' + (++n) : token);
  if (/^INSERT OR IGNORE/i.test(text)) text = text.replace(/^INSERT OR IGNORE/i, 'INSERT') + ' ON CONFLICT DO NOTHING';
  if (/^INSERT INTO (users|children|bookings|ads|tickets|community_groups|messages|sos_alerts|invoices|holidays)\b/i.test(text)) text += ' RETURNING id';
  return text;
}

function open() {
  const { port1, port2 } = new MessageChannel();
  const worker = new Worker(require.resolve('./postgres-worker'), { workerData: port2, transferList: [port2] });
  worker.unref();
  port1.unref();
  function query(text, values = []) {
    const signal = new Int32Array(new SharedArrayBuffer(4));
    port1.postMessage({ text, values, signal });
    if (Atomics.wait(signal, 0, 0, 45000) === 'timed-out') {
      // A late reply or unknown transaction state must never reach another request.
      console.error('Postgres worker timed out');
      process.exit(1);
    }
    const result = receiveMessageOnPort(port1).message;
    if (result.error) throw Object.assign(new Error(result.error), { code: result.code });
    return result;
  }
  query(fs.readFileSync(path.join(__dirname, 'schema.pg.sql'), 'utf8'));
  return {
    exec: sql => query(sql === 'BEGIN IMMEDIATE' ? 'BEGIN ISOLATION LEVEL SERIALIZABLE' : sql),
    prepare: sql => ({
      get: (...args) => query(translate(sql), args).rows[0],
      all: (...args) => query(translate(sql), args).rows,
      run: (...args) => {
        const { rows, rowCount } = query(translate(sql), args);
        return { changes: rowCount, lastInsertRowid: rows[0]?.id };
      },
    }),
    close: () => worker.terminate(),
  };
}
module.exports = { open, translate };
