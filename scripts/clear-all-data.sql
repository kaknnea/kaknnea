-- ============================================================
-- CLEAR ALL DATA (including products and all relations)
-- WARNING: Deletes everything except system tables:
--          users, roles, permissions, stores, units,
--          payment_methods, business_settings, currencies,
--          expense_categories, flyway_schema_history
-- Usage:
--   mysql -u kaknnea -pkaknnea -h 127.0.0.1 -P 3310 kaknnea_pos < scripts/clear-all-data.sql
-- ============================================================

SET FOREIGN_KEY_CHECKS = 0;

-- ── Transactional: Sales & Payments ──────────────────────────
TRUNCATE TABLE sale_items;
TRUNCATE TABLE sale_lines;
TRUNCATE TABLE sale_discounts;
TRUNCATE TABLE payments;
TRUNCATE TABLE payment_audit_log;
TRUNCATE TABLE transactions;
TRUNCATE TABLE sales;
TRUNCATE TABLE carts;
TRUNCATE TABLE cart_items;
TRUNCATE TABLE predefined_tickets;
TRUNCATE TABLE ticket_operation_log;

-- ── Transactional: Shifts & Cash ─────────────────────────────
TRUNCATE TABLE shifts;
TRUNCATE TABLE cash_events;

-- ── Transactional: Inventory & Stock ─────────────────────────
TRUNCATE TABLE stock_movements;
TRUNCATE TABLE stock_transfer_lines;
TRUNCATE TABLE stock_transfers;
TRUNCATE TABLE inventory_snapshots;
TRUNCATE TABLE stocks;
TRUNCATE TABLE stock_items;

-- ── Transactional: Purchasing ─────────────────────────────────
TRUNCATE TABLE purchase_rfq_lines;
TRUNCATE TABLE purchase_rfqs;
TRUNCATE TABLE purchase_order_lines;
TRUNCATE TABLE purchase_orders;
TRUNCATE TABLE goods_receipt_lines;
TRUNCATE TABLE goods_receipts;
TRUNCATE TABLE supplier_invoice_lines;
TRUNCATE TABLE supplier_invoices;
TRUNCATE TABLE supplier_payments;
TRUNCATE TABLE purchase_return_lines;
TRUNCATE TABLE purchase_returns;
TRUNCATE TABLE purchase_lines;
TRUNCATE TABLE purchases;
TRUNCATE TABLE purchase_activities;
TRUNCATE TABLE purchase_attachments;

-- ── Transactional: Delivery & Production ─────────────────────
TRUNCATE TABLE delivery_note_lines;
TRUNCATE TABLE delivery_notes;
TRUNCATE TABLE production_order_lines;
TRUNCATE TABLE production_orders;
TRUNCATE TABLE production_recipe_lines;
TRUNCATE TABLE production_recipes;

-- ── Transactional: EOD Reports ───────────────────────────────
TRUNCATE TABLE eod_invoice_snapshots;
TRUNCATE TABLE eod_snapshots;
TRUNCATE TABLE eod_collection_summaries;
TRUNCATE TABLE eod_aging_summaries;
TRUNCATE TABLE eod_customer_credits;

-- ── Transactional: Customers & Credit ────────────────────────
TRUNCATE TABLE customer_credit_allocations;
TRUNCATE TABLE customer_credit_opening_balances;
TRUNCATE TABLE customer_credit_accounts;
TRUNCATE TABLE customers;

-- ── Transactional: Expenses ──────────────────────────────────
TRUNCATE TABLE expenses;

-- ── Transactional: Audit ─────────────────────────────────────
TRUNCATE TABLE audit_logs;
TRUNCATE TABLE login_audit_logs;

-- ── Master: Products & Relations ─────────────────────────────
TRUNCATE TABLE supplier_catalog_items;
TRUNCATE TABLE product_bundle_components;
TRUNCATE TABLE product_images;
TRUNCATE TABLE product_modifier_groups;
TRUNCATE TABLE product_unit_conversions;
TRUNCATE TABLE price_list_items;
TRUNCATE TABLE price_lists;
TRUNCATE TABLE products;

-- ── Master: Suppliers ────────────────────────────────────────
TRUNCATE TABLE suppliers;

-- ── Master: Categories & Modifiers ───────────────────────────
TRUNCATE TABLE modifier_options;
TRUNCATE TABLE modifier_groups;
TRUNCATE TABLE categories;

SET FOREIGN_KEY_CHECKS = 1;

SELECT CONCAT(
  '✅ All clear. ',
  'Products: ',    (SELECT COUNT(*) FROM products),
  ' | Categories: ',(SELECT COUNT(*) FROM categories),
  ' | Suppliers: ', (SELECT COUNT(*) FROM suppliers),
  ' | Customers: ', (SELECT COUNT(*) FROM customers),
  ' | Sales: ',     (SELECT COUNT(*) FROM sales),
  ' | Stock: ',     (SELECT COUNT(*) FROM stocks)
) AS status;
