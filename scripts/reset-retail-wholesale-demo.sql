-- ============================================================
-- RESET RETAIL / WHOLESALE DEMO DATA
--
-- WARNING: This clears operational demo data from the current
-- database, then creates a realistic retail + wholesale sample.
-- It intentionally keeps login/system master tables:
--   users, roles, permissions, stores, units, business settings.
--
-- Usage:
--   mysql -u kaknnea -pkaknnea -h 127.0.0.1 -P 3310 kaknnea_pos < scripts/reset-retail-wholesale-demo.sql
-- ============================================================

SET FOREIGN_KEY_CHECKS = 0;

-- Operational data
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

TRUNCATE TABLE shifts;
TRUNCATE TABLE cash_events;

TRUNCATE TABLE stock_movements;
TRUNCATE TABLE stock_transfer_lines;
TRUNCATE TABLE stock_transfers;
TRUNCATE TABLE inventory_snapshots;
TRUNCATE TABLE stocks;
TRUNCATE TABLE stock_items;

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

TRUNCATE TABLE delivery_note_lines;
TRUNCATE TABLE delivery_notes;
TRUNCATE TABLE production_order_lines;
TRUNCATE TABLE production_orders;
TRUNCATE TABLE production_recipe_lines;
TRUNCATE TABLE production_recipes;

TRUNCATE TABLE eod_invoice_snapshots;
TRUNCATE TABLE eod_snapshots;
TRUNCATE TABLE eod_collection_summaries;
TRUNCATE TABLE eod_aging_summaries;
TRUNCATE TABLE eod_customer_credits;

TRUNCATE TABLE customer_credit_allocations;
TRUNCATE TABLE customer_credit_opening_balances;
TRUNCATE TABLE customer_credit_accounts;
TRUNCATE TABLE customers;

TRUNCATE TABLE expenses;
TRUNCATE TABLE audit_logs;
TRUNCATE TABLE login_audit_logs;

-- Demo master data
TRUNCATE TABLE supplier_catalog_items;
TRUNCATE TABLE product_bundle_components;
TRUNCATE TABLE product_images;
TRUNCATE TABLE product_modifier_groups;
TRUNCATE TABLE product_unit_conversions;
TRUNCATE TABLE price_list_items;
TRUNCATE TABLE price_lists;
TRUNCATE TABLE products;
TRUNCATE TABLE suppliers;
TRUNCATE TABLE modifier_options;
TRUNCATE TABLE modifier_groups;
TRUNCATE TABLE categories;

SET FOREIGN_KEY_CHECKS = 1;

-- Keep stores, but ensure the demo can show store-to-store transfer orders.
INSERT INTO stores (name, address, phone, created_at, updated_at)
SELECT 'Warehouse', 'Phnom Penh, Cambodia', '+855 23 700 002', NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM stores WHERE name = 'Warehouse');

-- Runtime anchors
SET @store_id := COALESCE((SELECT id FROM stores WHERE name <> 'Warehouse' ORDER BY id LIMIT 1), (SELECT id FROM stores ORDER BY id LIMIT 1), 1);
SET @warehouse_id := COALESCE((SELECT id FROM stores WHERE name = 'Warehouse' ORDER BY id LIMIT 1), @store_id);
SET @user_id := COALESCE((SELECT id FROM users WHERE active = true ORDER BY id LIMIT 1), 1);
SET @each_id := COALESCE((SELECT id FROM units WHERE code = 'EACH' LIMIT 1), (SELECT id FROM units ORDER BY id LIMIT 1));
SET @kg_id := COALESCE((SELECT id FROM units WHERE code = 'KG' LIMIT 1), @each_id);
SET @pack_id := COALESCE((SELECT id FROM units WHERE code = 'PACK' LIMIT 1), @each_id);
SET @box_id := COALESCE((SELECT id FROM units WHERE code = 'BOX' LIMIT 1), @each_id);

-- Categories
INSERT INTO categories (id, name_en, name_km, display_order, active, created_at, updated_at) VALUES
(1, 'Beverages', 'Beverages', 1, true, NOW(), NOW()),
(2, 'Grocery Staples', 'Grocery Staples', 2, true, NOW(), NOW()),
(3, 'Frozen Food', 'Frozen Food', 3, true, NOW(), NOW()),
(4, 'Household', 'Household', 4, true, NOW(), NOW()),
(5, 'Snacks', 'Snacks', 5, true, NOW(), NOW()),
(6, 'Wholesale Packs', 'Wholesale Packs', 6, true, NOW(), NOW());

-- Suppliers
INSERT INTO suppliers
  (id, name, contact_person, phone, email, address, payment_terms, lead_time_days,
   tax_id, default_currency, active, notes, created_at, updated_at)
VALUES
(1, 'Phnom Penh Wholesale Supply', 'Sok Vannak', '+855 12 210 001', 'orders@ppwholesale.kh',
 'St. 271, Phnom Penh', 'Net 15', 2, 'KHTAX-001', 'KHR', true, 'Core retail grocery and beverage supplier.', NOW(), NOW()),
(2, 'Fresh Farm Cambodia', 'Dina Chhun', '+855 12 210 002', 'sales@freshfarm.kh',
 'Kandal Province', 'COD', 1, 'KHTAX-002', 'KHR', true, 'Daily fresh and chilled items.', NOW(), NOW()),
(3, 'Mekong Frozen Supply', 'Sophal Dara', '+855 12 210 003', 'frozen@mekongsupply.kh',
 'Russey Keo, Phnom Penh', 'Net 14', 3, 'KHTAX-003', 'KHR', true, 'Frozen meatballs, sausage, and seafood.', NOW(), NOW()),
(4, 'City Packaging Cambodia', 'Ratana Chan', '+855 12 210 004', 'packaging@citypack.kh',
 'Por Senchey, Phnom Penh', 'Net 15', 4, 'KHTAX-004', 'KHR', true, 'Retail bags, cups, labels, and cartons.', NOW(), NOW());

-- Customers: walk-in retail plus wholesale/business accounts.
INSERT INTO customers
  (id, customer_code, type, status, name_en, name_km, display_name, phone, email, address,
   contact_person, payment_terms, tax_number, notes, credit_limit, credit_balance, credit_hold, created_at, updated_at)
VALUES
(1, 'CUST-WALKIN', 'RETAIL', 'ACTIVE', 'Walk-in Customer', 'Walk-in Customer', 'Walk-in Customer',
 NULL, NULL, 'Phnom Penh', NULL, 'Due on receipt', NULL, 'Default POS counter customer.', 0, 0, false, NOW(), NOW()),
(2, 'CUST-SOKHA', 'RETAIL', 'ACTIVE', 'Sokha Retail Customer', 'Sokha Retail Customer', 'Sokha Retail Customer',
 '+855 12 501 001', 'sokha@example.com', 'BKK1, Phnom Penh', 'Sokha', 'Due on receipt', NULL, 'Regular neighborhood customer.', 200000, 0, false, NOW(), NOW()),
(3, 'CUST-DARA', 'RETAIL', 'ACTIVE', 'Dara Family', 'Dara Family', 'Dara Family',
 '+855 12 501 002', NULL, 'Toul Kork, Phnom Penh', 'Dara', 'Due on receipt', NULL, 'Monthly household grocery buyer.', 300000, 0, false, NOW(), NOW()),
(4, 'CUST-LOTUS', 'WHOLESALE', 'ACTIVE', 'Lotus Mini Mart', 'Lotus Mini Mart', 'Lotus Mini Mart',
 '+855 23 501 010', 'buy@lotusmart.kh', 'Sen Sok, Phnom Penh', 'Ms. Lina', 'Net 15', 'VAT-LOTUS-01', 'Wholesale account for weekly restock.', 5000000, 0, false, NOW(), NOW()),
(5, 'CUST-HOTEL', 'WHOLESALE', 'ACTIVE', 'Golden Hotel Supply', 'Golden Hotel Supply', 'Golden Hotel Supply',
 '+855 23 501 011', 'purchase@goldenhotel.kh', 'Riverside, Phnom Penh', 'Mr. Piseth', 'Net 30', 'VAT-HOTEL-01', 'Hotel pantry and housekeeping account.', 10000000, 0, false, NOW(), NOW());

-- Products
INSERT INTO products
  (id, sku, barcode, name_en, name_km, description, category_id, price, cost,
   sellable, purchasable, track_inventory, product_type, sale_unit_id, purchase_unit_id,
   stock_unit_id, low_stock_threshold, active, created_at, updated_at)
VALUES
(1, 'DRK-WAT-500', '885000000001', 'Pure Water 500ml', 'Pure Water 500ml', 'Retail bottled water.', 1, 2000, 850, true, true, true, 'SALE_ITEM', @each_id, @each_id, @each_id, 24, true, NOW(), NOW()),
(2, 'DRK-COLA-330', '885000000002', 'Cola Can 330ml', 'Cola Can 330ml', 'Single can soft drink.', 1, 3500, 2100, true, true, true, 'SALE_ITEM', @each_id, @each_id, @each_id, 24, true, NOW(), NOW()),
(3, 'DRK-ENERGY-250', '885000000003', 'Energy Drink 250ml', 'Energy Drink 250ml', 'Cold energy drink.', 1, 4500, 2700, true, true, true, 'SALE_ITEM', @each_id, @each_id, @each_id, 18, true, NOW(), NOW()),
(4, 'GRC-RICE-5KG', '885000000004', 'Jasmine Rice 5kg', 'Jasmine Rice 5kg', 'Premium household rice bag.', 2, 39000, 31000, true, true, true, 'SALE_ITEM', @pack_id, @pack_id, @pack_id, 8, true, NOW(), NOW()),
(5, 'GRC-OIL-1L', '885000000005', 'Cooking Oil 1L', 'Cooking Oil 1L', 'Vegetable cooking oil.', 2, 12000, 8800, true, true, true, 'SALE_ITEM', @each_id, @each_id, @each_id, 12, true, NOW(), NOW()),
(6, 'GRC-FISHSAUCE', '885000000006', 'Fish Sauce 700ml', 'Fish Sauce 700ml', 'Everyday condiment.', 2, 6500, 4200, true, true, true, 'SALE_ITEM', @each_id, @each_id, @each_id, 18, true, NOW(), NOW()),
(7, 'GRC-NOODLE-BOX', '885000000007', 'Instant Noodle Box 30pcs', 'Instant Noodle Box 30pcs', 'Wholesale and retail noodle carton.', 6, 48000, 36000, true, true, true, 'SALE_ITEM', @box_id, @box_id, @box_id, 6, true, NOW(), NOW()),
(8, 'FRZ-MEATBALL-1KG', '885000000008', 'Frozen Meatball 1kg', 'Frozen Meatball 1kg', 'Frozen meatball pack.', 3, 18000, 12000, true, true, true, 'SALE_ITEM', @pack_id, @pack_id, @pack_id, 10, true, NOW(), NOW()),
(9, 'FRZ-SAUSAGE-1KG', '885000000009', 'Pork Sausage 1kg', 'Pork Sausage 1kg', 'Frozen sausage pack.', 3, 22000, 15000, true, true, true, 'SALE_ITEM', @pack_id, @pack_id, @pack_id, 10, true, NOW(), NOW()),
(10, 'HSH-DETERGENT-3KG', '885000000010', 'Laundry Detergent 3kg', 'Laundry Detergent 3kg', 'Household detergent bag.', 4, 28000, 20500, true, true, true, 'SALE_ITEM', @pack_id, @pack_id, @pack_id, 8, true, NOW(), NOW()),
(11, 'SNK-CHIPS-80G', '885000000011', 'Potato Chips 80g', 'Potato Chips 80g', 'Retail snack pack.', 5, 4500, 2600, true, true, true, 'SALE_ITEM', @each_id, @each_id, @each_id, 30, true, NOW(), NOW()),
(12, 'PKG-BAG-50', '885000000012', 'Shopping Bag Pack 50pcs', 'Shopping Bag Pack 50pcs', 'Retail checkout bags.', 4, 12000, 7500, true, true, true, 'SALE_ITEM', @pack_id, @pack_id, @pack_id, 10, true, NOW(), NOW());

-- Stock in current store. Keep legacy stocks filled too for older screens.
INSERT INTO stock_items (product_id, store_id, quantity, low_stock_threshold, version, updated_at)
VALUES
(1, @store_id, 360, 24, 0, NOW()),
(2, @store_id, 180, 24, 0, NOW()),
(3, @store_id, 120, 18, 0, NOW()),
(4, @store_id, 42, 8, 0, NOW()),
(5, @store_id, 65, 12, 0, NOW()),
(6, @store_id, 80, 18, 0, NOW()),
(7, @store_id, 18, 6, 0, NOW()),
(8, @store_id, 35, 10, 0, NOW()),
(9, @store_id, 30, 10, 0, NOW()),
(10, @store_id, 28, 8, 0, NOW()),
(11, @store_id, 240, 30, 0, NOW()),
(12, @store_id, 55, 10, 0, NOW());

INSERT INTO stock_items (product_id, store_id, quantity, low_stock_threshold, version, updated_at)
VALUES
(1, @warehouse_id, 0, 24, 0, NOW()),
(2, @warehouse_id, 0, 24, 0, NOW()),
(3, @warehouse_id, 0, 18, 0, NOW()),
(4, @warehouse_id, 0, 8, 0, NOW()),
(5, @warehouse_id, 0, 12, 0, NOW()),
(6, @warehouse_id, 0, 18, 0, NOW()),
(7, @warehouse_id, 0, 6, 0, NOW()),
(8, @warehouse_id, 0, 10, 0, NOW()),
(9, @warehouse_id, 0, 10, 0, NOW()),
(10, @warehouse_id, 0, 8, 0, NOW()),
(11, @warehouse_id, 0, 30, 0, NOW()),
(12, @warehouse_id, 0, 10, 0, NOW())
ON DUPLICATE KEY UPDATE updated_at = VALUES(updated_at);

INSERT INTO stock_transfers
  (id, transfer_number, from_store_id, to_store_id, status, notes, created_at)
VALUES
  (1, 'TRF-2026-0001', @store_id, @warehouse_id, 'DRAFT', 'Demo replenishment transfer from shop to warehouse.', NOW());

INSERT INTO stock_transfer_lines (transfer_id, product_id, quantity) VALUES
(1, 1, 24),
(1, 2, 12),
(1, 7, 2);

INSERT INTO stocks (product_id, quantity, fifo_value, last_adjusted_at, created_at, updated_at)
SELECT id, ROUND(CASE id
  WHEN 1 THEN 360 WHEN 2 THEN 180 WHEN 3 THEN 120 WHEN 4 THEN 42
  WHEN 5 THEN 65 WHEN 6 THEN 80 WHEN 7 THEN 18 WHEN 8 THEN 35
  WHEN 9 THEN 30 WHEN 10 THEN 28 WHEN 11 THEN 240 WHEN 12 THEN 55
  ELSE 0 END), cost * CASE id
  WHEN 1 THEN 360 WHEN 2 THEN 180 WHEN 3 THEN 120 WHEN 4 THEN 42
  WHEN 5 THEN 65 WHEN 6 THEN 80 WHEN 7 THEN 18 WHEN 8 THEN 35
  WHEN 9 THEN 30 WHEN 10 THEN 28 WHEN 11 THEN 240 WHEN 12 THEN 55
  ELSE 0 END, NOW(), NOW(), NOW()
FROM products;

-- One open shift with clean close behavior: only HOLD tickets, no DRAFT/IN_PROGRESS blockers.
INSERT INTO shifts
  (id, opened_by, cashier_id, store_id, status, opening_cash, expected_cash,
   closing_cash, variance, opened_at)
VALUES
  (1, @user_id, @user_id, @store_id, 'OPEN', 100000.00, 100000.00, NULL, NULL, NOW() - INTERVAL 2 HOUR);

-- Completed retail sale: small basket, cash.
INSERT INTO sales
  (id, sale_number, cashier_id, customer_id, shift_id, status, subtotal, discount_amount,
   tax_rate, tax_amount, grand_total, total_amount, paid_amount, change_amount, note,
   client_ref, paid_at, created_at, updated_at, stock_applied, delivery_charge,
   other_charge, deposit_amount, order_mode)
VALUES
  (1, 'INV-DEMO-0001', @user_id, 1, 1, 'PAID', 58500.00, 0.00, 0, 0.00,
   58500.00, 58500.00, 60000.00, 1500.00, 'Retail counter basket paid by cash.',
   'demo-paid-retail-0001', NOW() - INTERVAL 95 MINUTE, NOW() - INTERVAL 95 MINUTE,
   NOW() - INTERVAL 95 MINUTE, true, 0.00, 0.00, 0.00, 'WALK_IN');

INSERT INTO sale_lines
  (sale_id, product_id, quantity, unit_price, line_discount, line_total,
   refunded_quantity, delivered_quantity, stock_deducted_quantity)
VALUES
  (1, 1, 6, 2000.00, 0.00, 12000.00, 0.00, 6, 6),
  (1, 2, 4, 3500.00, 0.00, 14000.00, 0.00, 4, 4),
  (1, 5, 1, 12000.00, 0.00, 12000.00, 0.00, 1, 1),
  (1, 11, 5, 4500.00, 2000.00, 20500.00, 0.00, 5, 5);

INSERT INTO payments
  (sale_id, shift_id, customer_id, store_id, method, payment_method, amount,
   currency, status, reference_number, transaction_id, created_at, updated_at, created_by)
VALUES
  (1, 1, 1, @store_id, 'CASH', 'CASH', 60000.00, 'KHR', 'COMPLETED',
   'PAY-DEMO-0001', 'CASH-DEMO-0001', NOW() - INTERVAL 95 MINUTE,
   NOW() - INTERVAL 95 MINUTE, 'demo');

-- Wholesale credit invoice.
INSERT INTO sales
  (id, sale_number, cashier_id, customer_id, shift_id, status, subtotal, discount_amount,
   tax_rate, tax_amount, grand_total, total_amount, paid_amount, change_amount, note,
   client_ref, credit_issued_at, credit_due_at, credit_term_days, created_at, updated_at,
   stock_applied, delivery_charge, other_charge, deposit_amount, order_mode)
VALUES
  (2, 'INV-DEMO-0002', @user_id, 4, 1, 'CREDIT', 392000.00, 12000.00, 0, 0.00,
   380000.00, 380000.00, 0.00, 0.00, 'Wholesale restock on Net 15 terms.',
   'demo-credit-wholesale-0002', NOW() - INTERVAL 70 MINUTE,
   NOW() + INTERVAL 15 DAY, 15, NOW() - INTERVAL 70 MINUTE,
   NOW() - INTERVAL 70 MINUTE, true, 0.00, 0.00, 0.00, 'DELIVERY');

INSERT INTO sale_lines
  (sale_id, product_id, quantity, unit_price, line_discount, line_total,
   refunded_quantity, delivered_quantity, stock_deducted_quantity)
VALUES
  (2, 7, 4, 48000.00, 6000.00, 186000.00, 0.00, 4, 4),
  (2, 4, 3, 39000.00, 3000.00, 114000.00, 0.00, 3, 3),
  (2, 8, 5, 18000.00, 3000.00, 87000.00, 0.00, 5, 5),
  (2, 12, 1, 12000.00, 0.00, 12000.00, 0.00, 1, 1);

UPDATE customers SET credit_balance = 380000.00 WHERE id = 4;

-- Held sale tickets to demo recall/hold flow without blocking shift close.
INSERT INTO sales
  (id, sale_number, cashier_id, customer_id, shift_id, status, display_name, subtotal,
   discount_amount, tax_rate, tax_amount, grand_total, total_amount, paid_amount,
   change_amount, note, client_ref, created_at, updated_at, stock_applied,
   delivery_charge, other_charge, deposit_amount, order_mode)
VALUES
  (3, 'HOLD-DEMO-0003', @user_id, 2, 1, 'HOLD', 'Sokha hold basket',
   56000.00, 0.00, 0, 0.00, 56000.00, 56000.00, 0.00, 0.00,
   'Customer will return this afternoon.', 'demo-hold-retail-0003',
   NOW() - INTERVAL 35 MINUTE, NOW() - INTERVAL 35 MINUTE, false, 0.00, 0.00, 0.00, 'WALK_IN'),
  (4, 'HOLD-DEMO-0004', @user_id, 5, 1, 'HOLD', 'Golden Hotel hold order',
   188000.00, 8000.00, 0, 0.00, 180000.00, 180000.00, 0.00, 0.00,
   'Wholesale customer checking delivery schedule.', 'demo-hold-wholesale-0004',
   NOW() - INTERVAL 20 MINUTE, NOW() - INTERVAL 20 MINUTE, false, 0.00, 0.00, 0.00, 'DELIVERY');

INSERT INTO sale_lines
  (sale_id, product_id, quantity, unit_price, line_discount, line_total,
   refunded_quantity, delivered_quantity, stock_deducted_quantity)
VALUES
  (3, 3, 4, 4500.00, 0.00, 18000.00, 0.00, 0, 0),
  (3, 6, 2, 6500.00, 0.00, 13000.00, 0.00, 0, 0),
  (3, 10, 1, 28000.00, 3000.00, 25000.00, 0.00, 0, 0),
  (4, 7, 3, 48000.00, 6000.00, 138000.00, 0.00, 0, 0),
  (4, 9, 2, 22000.00, 2000.00, 42000.00, 0.00, 0, 0);

-- Keep stock aligned with the completed/credit sales only. Held tickets do not deduct stock.
UPDATE stock_items si
JOIN (
  SELECT product_id, SUM(stock_deducted_quantity) deducted
  FROM sale_lines
  GROUP BY product_id
) used ON used.product_id = si.product_id
SET si.quantity = si.quantity - used.deducted,
    si.updated_at = NOW();

UPDATE stocks st
JOIN products p ON p.id = st.product_id
JOIN stock_items si ON si.product_id = st.product_id AND si.store_id = @store_id
SET st.quantity = ROUND(si.quantity),
    st.fifo_value = si.quantity * p.cost,
    st.last_adjusted_at = NOW(),
    st.updated_at = NOW();

UPDATE shifts
SET expected_cash = opening_cash + 60000.00
WHERE id = 1;

SELECT CONCAT(
  'Demo reset complete. Products: ', (SELECT COUNT(*) FROM products),
  ' | Customers: ', (SELECT COUNT(*) FROM customers),
  ' | Suppliers: ', (SELECT COUNT(*) FROM suppliers),
  ' | Sales: ', (SELECT COUNT(*) FROM sales),
  ' | Held tickets: ', (SELECT COUNT(*) FROM sales WHERE status = 'HOLD'),
  ' | Open shifts: ', (SELECT COUNT(*) FROM shifts WHERE status = 'OPEN')
) AS status;
