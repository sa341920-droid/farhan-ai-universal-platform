PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_workspace_system_settings (
 workspace_id TEXT PRIMARY KEY REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 business_name TEXT NOT NULL DEFAULT '',
 default_currency TEXT NOT NULL DEFAULT 'PKR' CHECK(default_currency IN ('PKR','USD','GBP','EUR','AED','SAR','CAD','AUD')),
 timezone TEXT NOT NULL DEFAULT 'Asia/Karachi',
 locale TEXT NOT NULL DEFAULT 'en-PK' CHECK(locale IN ('en-PK','ur-PK','en-US','ar-SA')),
 date_format TEXT NOT NULL DEFAULT 'dd/mm/yyyy' CHECK(date_format IN ('dd/mm/yyyy','yyyy-mm-dd','mm/dd/yyyy')),
 low_stock_threshold INTEGER NOT NULL DEFAULT 5 CHECK(low_stock_threshold BETWEEN 0 AND 100000),
 tax_rate_pct REAL NOT NULL DEFAULT 0 CHECK(tax_rate_pct BETWEEN 0 AND 100),
 invoice_prefix TEXT NOT NULL DEFAULT 'INV',
 invoice_footer TEXT NOT NULL DEFAULT '',
 updated_by TEXT NOT NULL REFERENCES v2_users(id),
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='WORKSPACE_OWNER_SYSTEM_CONFIGURATION',test_evidence='Workspace owner-only system settings for business name, default currency, timezone, locale, date format, low-stock threshold, tax rate and invoice defaults; validated and audited. These settings are stored configuration; automatic propagation into every legacy form/report is not claimed. UI public/system-settings.html; API functions/api/v2/system-settings.js; tests scripts/test-system-settings.mjs; migration 0190.',updated_at=CURRENT_TIMESTAMP WHERE module_key='system_settings';
