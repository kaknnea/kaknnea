-- ============================================================
-- CLEAR TRANSACTIONS — Kaknnea POS
-- WARNING: Permanently deletes all transactional data.
--          Master data (products, customers, suppliers) is kept.
-- Usage:
--   mysql -u kaknnea -pkaknnea -h 127.0.0.1 -P 3310 kaknnea_pos < scripts/clear-transactions.sql
-- ============================================================

SET FOREIGN_KEY_CHECKS = 0;

TRUNCATE TABLE sale_items;
TRUNCATE TABLE sale_lines;
TRUNCATE TABLE sale_discounts;
TRUNCATE TABLE payments;
TRUNCATE TABLE sales;
TRUNCATE TABLE carts;
TRUNCATE TABLE cart_items;
TRUNCATE TABLE shifts;
TRUNCATE TABLE cash_events;
TRUNCATE TABLE stock_movements;
TRUNCATE TABLE inventory_snapshots;
TRUNCATE TABLE goods_receipt_lines;
TRUNCATE TABLE goods_receipts;
TRUNCATE TABLE purchase_order_lines;
TRUNCATE TABLE purchase_orders;
TRUNCATE TABLE purchase_rfq_lines;
TRUNCATE TABLE purchase_rfqs;
TRUNCATE TABLE purchase_activities;
TRUNCATE TABLE supplier_payments;
TRUNCATE TABLE supplier_invoices;
TRUNCATE TABLE supplier_invoice_lines;
TRUNCATE TABLE eod_invoice_snapshots;
TRUNCATE TABLE eod_snapshots;
TRUNCATE TABLE eod_collection_summaries;
TRUNCATE TABLE eod_aging_summaries;
TRUNCATE TABLE eod_customer_credits;
TRUNCATE TABLE delivery_note_lines;
TRUNCATE TABLE delivery_notes;
TRUNCATE TABLE production_order_lines;
TRUNCATE TABLE production_orders;
TRUNCATE TABLE expenses;
TRUNCATE TABLE audit_logs;
TRUNCATE TABLE login_audit_logs;

SET FOREIGN_KEY_CHECKS = 1;

SELECT CONCAT(
  '✅ Cleared. Sales: ',         (SELECT COUNT(*) FROM sales),
  ' | Payments: ',               (SELECT COUNT(*) FROM payments),
  ' | Shifts: ',                 (SELECT COUNT(*) FROM shifts),
  ' | Stock movements: ',        (SELECT COUNT(*) FROM stock_movements),
  ' | Purchase orders: ',        (SELECT COUNT(*) FROM purchase_orders)
) AS status;
