PRAGMA foreign_keys = ON;
-- POS UI uses the existing workspace-scoped product, customer and draft-order APIs.
UPDATE v2_module_registry
 SET status='IMPLEMENTED',
     frontend_status='IMPLEMENTED',
     backend_status='IMPLEMENTED',
     database_status='IMPLEMENTED',
     permission_status='IMPLEMENTED',
     integration_status='DRAFT_ORDER_POS',
     test_evidence='Responsive workspace POS cart loads saved products/customers, calculates line totals, discount/tax and creates a draft order through the existing authenticated orders API. Does not process payments, decrement/reserve stock, print fiscal receipts or publish orders. UI public/pos.html; existing API functions/api/v2/products.js, customers.js, orders.js; tests scripts/test-pos.mjs; migration 0163.',
     updated_at=CURRENT_TIMESTAMP
 WHERE module_key='pos';
