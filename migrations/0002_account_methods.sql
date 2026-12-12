-- Migration 0002: Dynamic Account Methods (JIO, Pixel, Xiaomi, etc.)
-- Allows admins to add/edit/delete account types from the dashboard without code changes.

CREATE TABLE IF NOT EXISTS account_methods (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE NOT NULL,
  duration_months INTEGER NOT NULL DEFAULT 12,
  ai_model_access TEXT NOT NULL DEFAULT 'Semua Model AI',
  notes TEXT NOT NULL DEFAULT '',
  badge_color TEXT NOT NULL DEFAULT 'slate',
  is_active INTEGER NOT NULL DEFAULT 1,
  created_by TEXT NOT NULL DEFAULT 'system',
  updated_by TEXT NOT NULL DEFAULT 'system',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

ALTER TABLE host_accounts ADD COLUMN account_method TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_hosts_method ON host_accounts(account_method);
