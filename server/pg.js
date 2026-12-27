'use strict';
// PostgreSQL + PostGIS helper module (re-exports the active pool and transaction helpers from db.js).
const { pool, q, tx } = require('./db');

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
 * Find verified, available home tutors within `radiusKm` using PostGIS ST_DWithin
 * on coordinates snapped to a ~550 m grid (0.005 deg) to preserve tutor home privacy.
 */
async function findNearbyTutors({ lat, lng, radiusKm = 3, category = null }) {
  const params = [lng, lat, radiusKm * 1000];
  let categorySql = '';
  if (category) {
    params.push(JSON.stringify([category]));
    categorySql = `AND tp.categories @> $${params.length}::jsonb`;
  }
  const { rows } = await pool.query(
    `WITH snapped AS (
       SELECT tp.user_id, u.name, tp.bio, tp.categories, tp.experience_years, tp.qualification,
              tp.rate_per_session, tp.mode, tp.rating_sum, tp.rating_count,
              ST_SetSRID(ST_MakePoint(ROUND(tp.lng / 0.005) * 0.005, ROUND(tp.lat / 0.005) * 0.005), 4326)::geography AS blurred_loc
         FROM tutor_profiles tp
         JOIN users u ON u.id = tp.user_id
        WHERE u.status = 'active'
          AND tp.available = 1
          AND tp.kyc_status = 'approved'
          AND tp.background_check != 'flagged'
          AND tp.mode IN ('offline', 'both')
          AND tp.lat IS NOT NULL
          AND tp.lng IS NOT NULL
          ${categorySql}
     )
     SELECT user_id AS id, name, bio, categories, experience_years, qualification,
            rate_per_session, mode, rating_sum, rating_count,
            ROUND((ST_Distance(blurred_loc, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography) / 1000.0)::numeric, 1) AS distance_km
       FROM snapped
      WHERE ST_DWithin(blurred_loc, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography, $3)
      ORDER BY distance_km ASC`,
    params
  );
  return rows;
}

async function healthCheck() {
  const { rows } = await pool.query('SELECT PostGIS_Version() AS postgis, current_database() AS db');
  return rows[0];
}

module.exports = { pool, q, tx, query, withTx, findNearbyTutors, healthCheck };
