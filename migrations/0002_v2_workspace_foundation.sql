PRAGMA foreign_keys = ON;
-- Isolated v2 tables: deliberately additive; existing legacy tables and rows are untouched.
CREATE TABLE IF NOT EXISTS v2_users (
 id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, display_name TEXT NOT NULL,
 password_hash TEXT NOT NULL, password_salt TEXT NOT NULL,
 role TEXT NOT NULL DEFAULT 'owner' CHECK(role IN ('owner','staff')),
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','disabled')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS v2_sessions (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES v2_users(id) ON DELETE CASCADE,
 token_hash TEXT NOT NULL UNIQUE, expires_at TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS v2_login_attempts (
 attempt_key TEXT PRIMARY KEY, count INTEGER NOT NULL DEFAULT 0, window_start INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS v2_products (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES v2_users(id),
 name TEXT NOT NULL, sku TEXT, price REAL NOT NULL DEFAULT 0 CHECK(price>=0),
 stock REAL NOT NULL DEFAULT 0 CHECK(stock>=0), description TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS v2_social_drafts (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES v2_users(id),
 platform TEXT NOT NULL, caption TEXT NOT NULL, scheduled_at TEXT,
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','pending_approval','approved','rejected')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS v2_approvals (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES v2_users(id),
 action_type TEXT NOT NULL, payload_json TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
 reviewed_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS v2_audit_log (
 id TEXT PRIMARY KEY, user_id TEXT, action TEXT NOT NULL, entity_type TEXT,
 entity_id TEXT, details_json TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_sessions_expiry ON v2_sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_v2_products_owner ON v2_products(user_id,created_at);
CREATE INDEX IF NOT EXISTS idx_v2_social_owner ON v2_social_drafts(user_id,created_at);
CREATE INDEX IF NOT EXISTS idx_v2_approvals_owner ON v2_approvals(user_id,status);
