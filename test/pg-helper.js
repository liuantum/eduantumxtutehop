'use strict';
// Shared PostgreSQL test harness. Creates a fresh isolated schema per test run and drops it on cleanup.
const crypto = require('node:crypto');
const { Pool } = require('pg');

function requireTestDbUrl() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    throw new Error(
      'TEST_DATABASE_URL is required to run tests against PostgreSQL + PostGIS.\n' +
      'Example: TEST_DATABASE_URL=postgresql://localhost:55432/tutehop_test npm test'
    );
  }
  return url;
}

async function createIsolatedSchema(prefix = 't_') {
  const baseUrl = requireTestDbUrl();
  const schema = prefix + crypto.randomBytes(6).toString('hex');
  const adminPool = new Pool({ connectionString: baseUrl });
  await adminPool.query(`CREATE SCHEMA "${schema}"`);

  const optValue = encodeURIComponent(`-c search_path=${schema},public`);
  const sep = baseUrl.includes('?') ? '&' : '?';
  const schemaUrl = `${baseUrl}${sep}options=${optValue}`;

  async function drop() {
    try {
      await adminPool.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    } finally {
      await adminPool.end();
    }
  }

  return { schema, baseUrl, schemaUrl, drop };
}

module.exports = { requireTestDbUrl, createIsolatedSchema };
