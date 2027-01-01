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

CREATE TABLE IF NOT EXISTS v2_customers (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES v2_users(id),
 name TEXT NOT NULL, phone TEXT, email TEXT, address TEXT, notes TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS v2_orders (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES v2_users(id),
 customer_id TEXT REFERENCES v2_customers(id), order_number TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','confirmed','completed','cancelled')),
 subtotal REAL NOT NULL DEFAULT 0 CHECK(subtotal>=0), discount REAL NOT NULL DEFAULT 0 CHECK(discount>=0),
 tax REAL NOT NULL DEFAULT 0 CHECK(tax>=0), total REAL NOT NULL DEFAULT 0 CHECK(total>=0),
 paid REAL NOT NULL DEFAULT 0 CHECK(paid>=0), notes TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(user_id,order_number)
);
CREATE TABLE IF NOT EXISTS v2_order_items (
 id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES v2_orders(id) ON DELETE CASCADE,
 product_id TEXT REFERENCES v2_products(id), description TEXT NOT NULL,
 quantity REAL NOT NULL CHECK(quantity>0), unit_price REAL NOT NULL CHECK(unit_price>=0),
 line_total REAL NOT NULL CHECK(line_total>=0)
);
CREATE TABLE IF NOT EXISTS v2_inventory_movements (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES v2_users(id),
 product_id TEXT NOT NULL REFERENCES v2_products(id), movement_type TEXT NOT NULL CHECK(movement_type IN ('in','out','adjustment')),
 quantity REAL NOT NULL CHECK(quantity>0), reference TEXT, notes TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS v2_ledger_entries (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES v2_users(id),
 entry_type TEXT NOT NULL CHECK(entry_type IN ('income','expense','payment','refund')),
 category TEXT NOT NULL, amount REAL NOT NULL CHECK(amount>0),
 reference_type TEXT, reference_id TEXT, description TEXT,
 verified INTEGER NOT NULL DEFAULT 0 CHECK(verified IN (0,1)),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_customers_owner ON v2_customers(user_id,created_at);
CREATE INDEX IF NOT EXISTS idx_v2_orders_owner ON v2_orders(user_id,created_at);
CREATE INDEX IF NOT EXISTS idx_v2_ledger_owner ON v2_ledger_entries(user_id,created_at);
CREATE INDEX IF NOT EXISTS idx_v2_inventory_product ON v2_inventory_movements(user_id,product_id,created_at);
