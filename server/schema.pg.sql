-- Tutehop PostgreSQL 17 + PostGIS 3.6 Schema
-- Equivalent to server/db.js (SQLite) with native PostGIS geography columns
-- and GIST spatial indexes for fast radius ("within 3 km") tutor searches.

CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('parent','tutor','admin','staff','accounts')),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended')),
  referral_code TEXT UNIQUE,
  referred_by BIGINT REFERENCES users(id),
  referral_rewarded SMALLINT NOT NULL DEFAULT 0,
  wallet_balance BIGINT NOT NULL DEFAULT 0, -- paise (1/100 rupee)
  failed_logins INTEGER NOT NULL DEFAULT 0,
  locked_until BIGINT,
  token_version INTEGER NOT NULL DEFAULT 0,
  staff_permissions JSONB,
  address TEXT,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  location GEOGRAPHY(Point, 4326) GENERATED ALWAYS AS (
    CASE WHEN lat IS NOT NULL AND lng IS NOT NULL
      THEN ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography
      ELSE NULL
    END
  ) STORED,
  email_verified SMALLINT NOT NULL DEFAULT 0,
  lang TEXT NOT NULL DEFAULT 'en',
  email_notifications SMALLINT NOT NULL DEFAULT 1,
  whatsapp_alerts SMALLINT NOT NULL DEFAULT 1,
  created_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())::BIGINT
);

CREATE TABLE IF NOT EXISTS tutor_profiles (
  user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  bio TEXT NOT NULL DEFAULT '',
  categories JSONB NOT NULL DEFAULT '[]'::jsonb,
  experience_years INTEGER NOT NULL DEFAULT 0,
  qualification TEXT NOT NULL DEFAULT '',
  rate_per_session BIGINT NOT NULL DEFAULT 30000, -- paise
  mode TEXT NOT NULL DEFAULT 'both' CHECK (mode IN ('online','offline','both')),
  gender TEXT NOT NULL DEFAULT '',
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  location GEOGRAPHY(Point, 4326) GENERATED ALWAYS AS (
    CASE WHEN lat IS NOT NULL AND lng IS NOT NULL
      THEN ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography
      ELSE NULL
    END
  ) STORED,
  address TEXT,
  available SMALLINT NOT NULL DEFAULT 0,
  kyc_status TEXT NOT NULL DEFAULT 'not_submitted'
    CHECK (kyc_status IN ('not_submitted','submitted','approved','rejected')),
  kyc_note TEXT,
  kyc_reviewed_by BIGINT REFERENCES users(id),
  kyc_reviewed_at BIGINT,
  police_verification SMALLINT NOT NULL DEFAULT 0,
  rating_sum INTEGER NOT NULL DEFAULT 0,
  rating_count INTEGER NOT NULL DEFAULT 0,
  demo_portrait SMALLINT,
  background_check TEXT NOT NULL DEFAULT 'not_started',
  background_note TEXT,
  background_checked_at BIGINT,
  offers_trial SMALLINT NOT NULL DEFAULT 1,
  trial_fee BIGINT NOT NULL DEFAULT 0,
  gstin TEXT,
  pan_number TEXT,
  payout_upi TEXT
);

CREATE TABLE IF NOT EXISTS kyc_documents (
  id BIGSERIAL PRIMARY KEY,
  tutor_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  doc_type TEXT NOT NULL,
  stored_name TEXT NOT NULL,
  original_name TEXT,
  mime TEXT NOT NULL,
  uploaded_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())::BIGINT
);

CREATE TABLE IF NOT EXISTS categories (
  slug TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  grp TEXT NOT NULL,
  icon TEXT
);

CREATE TABLE IF NOT EXISTS children (
  id BIGSERIAL PRIMARY KEY,
  parent_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  grade TEXT,
  age INTEGER
);

CREATE TABLE IF NOT EXISTS bookings (
  id BIGSERIAL PRIMARY KEY,
  parent_id BIGINT NOT NULL REFERENCES users(id),
  tutor_id BIGINT NOT NULL REFERENCES users(id),
  child_id BIGINT REFERENCES children(id),
  category TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('online','offline')),
  schedule_type TEXT NOT NULL CHECK (schedule_type IN ('once','daily','custom')),
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  days JSONB NOT NULL DEFAULT '[]'::jsonb,
  time TEXT NOT NULL,
  duration_min INTEGER NOT NULL DEFAULT 60,
  address TEXT,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  location GEOGRAPHY(Point, 4326) GENERATED ALWAYS AS (
    CASE WHEN lat IS NOT NULL AND lng IS NOT NULL
      THEN ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography
      ELSE NULL
    END
  ) STORED,
  notes TEXT,
  rate BIGINT NOT NULL,
  total_sessions INTEGER NOT NULL,
  gross_amount BIGINT NOT NULL,
  discount BIGINT NOT NULL DEFAULT 0,
  amount BIGINT NOT NULL,
  coupon_code TEXT,
  package_id BIGINT,
  is_trial SMALLINT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'requested'
    CHECK (status IN ('requested','accepted','rejected','cancelled','completed')),
  meeting_link TEXT,
  created_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())::BIGINT
);

CREATE TABLE IF NOT EXISTS sessions (
  id BIGSERIAL PRIMARY KEY,
  booking_id BIGINT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled'
    CHECK (status IN ('scheduled','on_the_way','in_progress','completed','cancelled','missed')),
  start_otp TEXT NOT NULL,
  started_at BIGINT,
  ended_at BIGINT,
  payout BIGINT,
  commission BIGINT,
  gst BIGINT,
  gross BIGINT,
  attendance TEXT,
  attendance_note TEXT,
  marked_by BIGINT,
  marked_at BIGINT,
  original_date TEXT,
  makeup_for BIGINT
);

CREATE TABLE IF NOT EXISTS tutor_locations (
  tutor_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  location GEOGRAPHY(Point, 4326) GENERATED ALWAYS AS (
    ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography
  ) STORED,
  accuracy DOUBLE PRECISION,
  updated_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS wallet_txns (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  type TEXT NOT NULL CHECK (type IN ('credit','debit')),
  amount BIGINT NOT NULL,
  balance_after BIGINT NOT NULL,
  reason TEXT NOT NULL,
  ref TEXT,
  created_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())::BIGINT
);

CREATE TABLE IF NOT EXISTS manual_payments (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  amount BIGINT NOT NULL,
  utr TEXT NOT NULL UNIQUE,
  proof_name TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  reviewed_by BIGINT REFERENCES users(id),
  note TEXT,
  created_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())::BIGINT
);

CREATE TABLE IF NOT EXISTS withdrawals (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  amount BIGINT NOT NULL,
  upi_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','rejected')),
  reviewed_by BIGINT REFERENCES users(id),
  created_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())::BIGINT
);

CREATE TABLE IF NOT EXISTS coupons (
  code TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('percent','flat')),
  value BIGINT NOT NULL,
  max_discount BIGINT,
  min_amount BIGINT NOT NULL DEFAULT 0,
  usage_limit INTEGER,
  per_user_limit INTEGER NOT NULL DEFAULT 1,
  used_count INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT,
  active SMALLINT NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS coupon_redemptions (
  id BIGSERIAL PRIMARY KEY,
  code TEXT NOT NULL REFERENCES coupons(code),
  user_id BIGINT NOT NULL REFERENCES users(id),
  booking_id BIGINT REFERENCES bookings(id),
  discount BIGINT NOT NULL,
  created_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())::BIGINT
);

CREATE TABLE IF NOT EXISTS ads (
  id BIGSERIAL PRIMARY KEY,
  advertiser_id BIGINT REFERENCES users(id),
  title TEXT NOT NULL,
  body TEXT,
  image_url TEXT,
  link TEXT,
  placement TEXT NOT NULL DEFAULT 'home' CHECK (placement IN ('home','search','community','dashboard')),
  days INTEGER NOT NULL DEFAULT 7,
  price BIGINT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','rejected','expired','paused')),
  starts_at BIGINT,
  ends_at BIGINT,
  impressions INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())::BIGINT
);

CREATE TABLE IF NOT EXISTS community_groups (
  id BIGSERIAL PRIMARY KEY,
  creator_id BIGINT NOT NULL REFERENCES users(id),
  name TEXT NOT NULL,
  apartment TEXT NOT NULL,
  category TEXT NOT NULL,
  grade TEXT,
  description TEXT,
  fee BIGINT NOT NULL,
  max_members INTEGER NOT NULL DEFAULT 10,
  tutor_id BIGINT REFERENCES users(id),
  schedule TEXT,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  location GEOGRAPHY(Point, 4326) GENERATED ALWAYS AS (
    CASE WHEN lat IS NOT NULL AND lng IS NOT NULL
      THEN ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography
      ELSE NULL
    END
  ) STORED,
  escrow BIGINT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','full','closed')),
  created_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())::BIGINT
);

CREATE TABLE IF NOT EXISTS group_members (
  id BIGSERIAL PRIMARY KEY,
  group_id BIGINT NOT NULL REFERENCES community_groups(id) ON DELETE CASCADE,
  parent_id BIGINT NOT NULL REFERENCES users(id),
  child_id BIGINT NOT NULL REFERENCES children(id),
  paid BIGINT NOT NULL,
  joined_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())::BIGINT,
  UNIQUE (group_id, child_id)
);

CREATE TABLE IF NOT EXISTS tickets (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  subject TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general',
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low','normal','high','urgent')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','resolved','closed')),
  assigned_to BIGINT REFERENCES users(id),
  booking_id BIGINT REFERENCES bookings(id),
  created_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())::BIGINT,
  updated_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())::BIGINT
);

CREATE TABLE IF NOT EXISTS ticket_messages (
  id BIGSERIAL PRIMARY KEY,
  ticket_id BIGINT NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  author_id BIGINT NOT NULL REFERENCES users(id),
  body TEXT NOT NULL,
  internal SMALLINT NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())::BIGINT
);

CREATE TABLE IF NOT EXISTS reviews (
  booking_id BIGINT PRIMARY KEY REFERENCES bookings(id),
  parent_id BIGINT NOT NULL,
  tutor_id BIGINT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  created_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())::BIGINT
);

CREATE TABLE IF NOT EXISTS sos_alerts (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  booking_id BIGINT REFERENCES bookings(id),
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  message TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','handled')),
  handled_by BIGINT REFERENCES users(id),
  created_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())::BIGINT
);

CREATE TABLE IF NOT EXISTS notifications (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  link TEXT,
  read SMALLINT NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())::BIGINT
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGSERIAL PRIMARY KEY,
  actor_id BIGINT,
  action TEXT NOT NULL,
  target TEXT,
  detail TEXT,
  ip TEXT,
  created_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())::BIGINT
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS holidays (
  id BIGSERIAL PRIMARY KEY,
  scope TEXT NOT NULL CHECK (scope IN ('platform','tutor','booking')),
  ref_id BIGINT,
  date TEXT NOT NULL,
  reason TEXT,
  created_by BIGINT NOT NULL REFERENCES users(id),
  moved INTEGER NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())::BIGINT,
  UNIQUE (scope, ref_id, date)
);

CREATE TABLE IF NOT EXISTS whatsapp_log (
  id BIGSERIAL PRIMARY KEY,
  to_phone TEXT NOT NULL,
  template TEXT,
  status TEXT NOT NULL,
  error TEXT,
  created_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())::BIGINT
);

CREATE TABLE IF NOT EXISTS payout_batches (
  id BIGSERIAL PRIMARY KEY,
  week_start TEXT NOT NULL UNIQUE,
  tutors INTEGER NOT NULL,
  gross BIGINT NOT NULL,
  commission BIGINT NOT NULL,
  gst BIGINT NOT NULL,
  net BIGINT NOT NULL,
  withdrawals_created INTEGER NOT NULL DEFAULT 0,
  created_by BIGINT REFERENCES users(id),
  created_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())::BIGINT
);

CREATE TABLE IF NOT EXISTS job_runs (
  name TEXT PRIMARY KEY,
  last_key TEXT,
  ran_at BIGINT
);

CREATE TABLE IF NOT EXISTS otps (
  id BIGSERIAL PRIMARY KEY,
  email TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('login','verify','reset','mfa')),
  code_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at BIGINT NOT NULL,
  used SMALLINT NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())::BIGINT
);

CREATE TABLE IF NOT EXISTS session_reviews (
  session_id BIGINT PRIMARY KEY REFERENCES sessions(id),
  booking_id BIGINT NOT NULL REFERENCES bookings(id),
  parent_id BIGINT NOT NULL,
  tutor_id BIGINT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  punctuality INTEGER CHECK (punctuality BETWEEN 1 AND 5),
  teaching INTEGER CHECK (teaching BETWEEN 1 AND 5),
  comment TEXT,
  created_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())::BIGINT
);

CREATE TABLE IF NOT EXISTS messages (
  id BIGSERIAL PRIMARY KEY,
  booking_id BIGINT NOT NULL REFERENCES bookings(id),
  sender_id BIGINT NOT NULL REFERENCES users(id),
  body TEXT NOT NULL,
  flagged SMALLINT NOT NULL DEFAULT 0,
  read SMALLINT NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())::BIGINT
);

CREATE TABLE IF NOT EXISTS call_logs (
  id BIGSERIAL PRIMARY KEY,
  booking_id BIGINT NOT NULL REFERENCES bookings(id),
  caller_id BIGINT NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL CHECK (kind IN ('masked_call','video')),
  status TEXT NOT NULL,
  provider_ref TEXT,
  started_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())::BIGINT,
  ended_at BIGINT
);

CREATE TABLE IF NOT EXISTS progress_reports (
  id BIGSERIAL PRIMARY KEY,
  booking_id BIGINT NOT NULL REFERENCES bookings(id),
  session_id BIGINT REFERENCES sessions(id),
  tutor_id BIGINT NOT NULL REFERENCES users(id),
  topics TEXT NOT NULL,
  understanding INTEGER CHECK (understanding BETWEEN 1 AND 5),
  strengths TEXT,
  improve TEXT,
  notes TEXT,
  created_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())::BIGINT
);

CREATE TABLE IF NOT EXISTS homework (
  id BIGSERIAL PRIMARY KEY,
  booking_id BIGINT NOT NULL REFERENCES bookings(id),
  tutor_id BIGINT NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  details TEXT,
  due_date TEXT,
  status TEXT NOT NULL DEFAULT 'assigned' CHECK (status IN ('assigned','done','reviewed')),
  parent_note TEXT,
  tutor_feedback TEXT,
  created_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())::BIGINT
);

CREATE TABLE IF NOT EXISTS packages (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  sessions INTEGER NOT NULL,
  validity_days INTEGER NOT NULL DEFAULT 30,
  discount_percent INTEGER NOT NULL DEFAULT 0,
  description TEXT,
  active SMALLINT NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS invoices (
  id BIGSERIAL PRIMARY KEY,
  number TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL CHECK (type IN ('commission','booking')),
  user_id BIGINT NOT NULL REFERENCES users(id),
  booking_id BIGINT REFERENCES bookings(id),
  session_id BIGINT REFERENCES sessions(id),
  period TEXT,
  gross BIGINT NOT NULL,
  commission_percent DOUBLE PRECISION NOT NULL,
  commission BIGINT NOT NULL,
  gst_percent DOUBLE PRECISION NOT NULL DEFAULT 0,
  gst BIGINT NOT NULL DEFAULT 0,
  net BIGINT NOT NULL,
  meta JSONB,
  created_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())::BIGINT
);

CREATE TABLE IF NOT EXISTS payment_orders (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  provider TEXT NOT NULL,
  order_id TEXT NOT NULL UNIQUE,
  amount BIGINT NOT NULL,
  status TEXT NOT NULL DEFAULT 'created' CHECK (status IN ('created','paid','failed')),
  payment_id TEXT,
  created_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())::BIGINT
);

CREATE TABLE IF NOT EXISTS email_log (
  id BIGSERIAL PRIMARY KEY,
  to_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  status TEXT NOT NULL,
  error TEXT,
  created_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW())::BIGINT
);

-- Relational indexes
CREATE INDEX IF NOT EXISTS idx_bookings_parent ON bookings(parent_id);
CREATE INDEX IF NOT EXISTS idx_bookings_tutor ON bookings(tutor_id);
CREATE INDEX IF NOT EXISTS idx_sessions_booking ON sessions(booking_id);
CREATE INDEX IF NOT EXISTS idx_sessions_date ON sessions(date, status);
CREATE INDEX IF NOT EXISTS idx_txn_user ON wallet_txns(user_id);
CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id, read);
CREATE INDEX IF NOT EXISTS idx_holidays_date ON holidays(date);
CREATE INDEX IF NOT EXISTS idx_otps_email ON otps(email, purpose);
CREATE INDEX IF NOT EXISTS idx_messages_booking ON messages(booking_id);
CREATE INDEX IF NOT EXISTS idx_invoices_user ON invoices(user_id);

-- PostGIS GIST spatial indexes (fast 3 km ST_DWithin radius searches)
CREATE INDEX IF NOT EXISTS idx_users_location ON users USING GIST (location);
CREATE INDEX IF NOT EXISTS idx_tutor_profiles_location ON tutor_profiles USING GIST (location);
CREATE INDEX IF NOT EXISTS idx_tutor_locations_location ON tutor_locations USING GIST (location);
CREATE INDEX IF NOT EXISTS idx_bookings_location ON bookings USING GIST (location);
CREATE INDEX IF NOT EXISTS idx_community_groups_location ON community_groups USING GIST (location);

CREATE TABLE IF NOT EXISTS tutehop_uploads (
  name TEXT PRIMARY KEY,
  visibility TEXT NOT NULL CHECK (visibility IN ('public','private')),
  mime TEXT NOT NULL,
  contents BYTEA NOT NULL CHECK (octet_length(contents) <= 5242880),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
