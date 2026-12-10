-- ER Studio Store — Cloudflare D1 / SQLite Schema (Migration 0001)
-- Optimized with indexes for low-CPU reads on Cloudflare Free Tier.

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'OWNER',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS host_accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  account_email TEXT UNIQUE NOT NULL,
  password_type TEXT NOT NULL DEFAULT '',
  two_fa TEXT NOT NULL DEFAULT '',
  authenticator_date TEXT NOT NULL DEFAULT '',
  promo_claimed TEXT NOT NULL DEFAULT '',
  promo_expired TEXT NOT NULL DEFAULT '',
  start_date TEXT NOT NULL DEFAULT '',
  tier_plan TEXT NOT NULL DEFAULT 'PRO',
  duration_months INTEGER NOT NULL DEFAULT 12,
  access_via TEXT NOT NULL DEFAULT '',
  reimburse TEXT NOT NULL DEFAULT 'no',
  claim_using TEXT NOT NULL DEFAULT '',
  price INTEGER NOT NULL DEFAULT 0,
  manual_slot_occupied INTEGER,
  max_slot INTEGER NOT NULL DEFAULT 5,
  notes TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL DEFAULT 'system',
  updated_by TEXT NOT NULL DEFAULT 'system',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email_slot TEXT NOT NULL DEFAULT '',
  still_in_family INTEGER NOT NULL DEFAULT 1,
  account_type TEXT NOT NULL DEFAULT 'Sharing',
  user_email TEXT NOT NULL DEFAULT '',
  phone_no TEXT NOT NULL DEFAULT '',
  duration_months INTEGER NOT NULL DEFAULT 1,
  start_date TEXT NOT NULL DEFAULT '',
  end_date TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  total_price_paid INTEGER NOT NULL DEFAULT 0,
  comments TEXT NOT NULL DEFAULT '',
  is_archive INTEGER NOT NULL DEFAULT 0,
  valid_note TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL DEFAULT 'system',
  updated_by TEXT NOT NULL DEFAULT 'system',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS expenses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL DEFAULT '',
  cost_description TEXT NOT NULL DEFAULT '',
  qty INTEGER NOT NULL DEFAULT 1,
  unit TEXT NOT NULL DEFAULT 'akun',
  price_per_qty INTEGER NOT NULL DEFAULT 0,
  total_price INTEGER NOT NULL DEFAULT 0,
  paid_to TEXT NOT NULL DEFAULT '',
  is_paid INTEGER NOT NULL DEFAULT 0,
  comments TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL DEFAULT 'system',
  updated_by TEXT NOT NULL DEFAULT 'system',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS cashflow (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  inflow INTEGER NOT NULL DEFAULT 0,
  outflow INTEGER NOT NULL DEFAULT 0,
  comments TEXT NOT NULL DEFAULT '',
  is_auto INTEGER NOT NULL DEFAULT 0,
  auto_type TEXT,
  created_by TEXT NOT NULL DEFAULT 'system',
  updated_by TEXT NOT NULL DEFAULT 'system',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS price_list (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  account_type TEXT NOT NULL,
  duration_months INTEGER NOT NULL,
  price INTEGER NOT NULL,
  updated_by TEXT NOT NULL DEFAULT 'system',
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(account_type, duration_months)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL,
  display_name TEXT NOT NULL,
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS idempotency_keys (
  key TEXT PRIMARY KEY,
  method TEXT NOT NULL,
  path TEXT NOT NULL,
  username TEXT NOT NULL,
  status_code INTEGER NOT NULL,
  response_body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Indexes to keep D1 row-reads and CPU time minimal
CREATE INDEX IF NOT EXISTS idx_subs_archive ON subscriptions(is_archive);
CREATE INDEX IF NOT EXISTS idx_subs_slot_family ON subscriptions(email_slot, still_in_family);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_idempotency_created ON idempotency_keys(created_at);
