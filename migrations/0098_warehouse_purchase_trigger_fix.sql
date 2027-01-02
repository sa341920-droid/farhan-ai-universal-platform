PRAGMA foreign_keys = ON;
-- The original purchase trigger updated v2_products.stock directly. Since migration 0082
-- introduced the warehouse ledger and its stock-sync triggers, leaving the old trigger
-- enabled would double-count receipts and create duplicate inventory movement records.
DROP TRIGGER IF EXISTS trg_v2_purchase_receipt_stock;
UPDATE v2_module_registry SET test_evidence='Multi-warehouse stock ledger, product stock synchronization, atomic transfers and adjustments; public checkout/cancellation, return restocking and purchase receipts route through MAIN warehouse stock. Legacy direct product-stock purchase trigger removed in migration 0098 to prevent double-counting; UI and automated tests. External notifications not enabled.',updated_at=CURRENT_TIMESTAMP WHERE module_key='warehouse_manager';
