'use strict';
// PostgreSQL + PostGIS connection pool helper (ready for full migration from SQLite).
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://localhost:5432/tutehop',
  max: Number(process.env.PG_POOL_MAX || 20),
});

async function query(text, params) {
  return pool.query(text, params);
}

async function withTx(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Find verified, available home tutors within `radiusKm` using PostGIS ST_DWithin.
 * Uses the GIST spatial index on `tutor_profiles.location`.
 */
async function findNearbyTutors({ lat, lng, radiusKm = 3, category = null }) {
  const params = [lng, lat, radiusKm * 1000];
  let categorySql = '';
  if (category) {
    params.push(JSON.stringify([category]));
    categorySql = `AND tp.categories @> $${params.length}::jsonb`;
  }
  const { rows } = await pool.query(
    `SELECT u.id, u.name, tp.bio, tp.categories, tp.experience_years, tp.qualification,
            tp.rate_per_session, tp.mode, tp.rating_sum, tp.rating_count,
            ROUND((ST_Distance(tp.location, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography) / 1000.0)::numeric, 1) AS distance_km
       FROM tutor_profiles tp
       JOIN users u ON u.id = tp.user_id
      WHERE u.status = 'active'
        AND tp.available = 1
        AND tp.kyc_status = 'approved'
        AND tp.background_check != 'flagged'
        AND tp.mode IN ('offline', 'both')
        AND tp.location IS NOT NULL
        AND ST_DWithin(tp.location, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography, $3)
        ${categorySql}
      ORDER BY distance_km ASC`,
    params
  );
  return rows;
}

async function healthCheck() {
  const { rows } = await pool.query('SELECT PostGIS_Version() AS postgis, current_database() AS db');
  return rows[0];
}

module.exports = { pool, query, withTx, findNearbyTutors, healthCheck };
