-- ============================================================
-- Backfill NULL sale_number for all existing sales
-- Format: PREFIX-YYYY-NNNNN (e.g., INV-2026-00197, SR-2026-00196)
-- PAID → SR (Sale Receipt)
-- CREDIT → INV (Sale Invoice)
-- DRAFT / VOID → still assign a number so they appear in UI
-- ============================================================

-- Preview what will be updated
SELECT id, status, order_date,
  CASE
    WHEN status = 'PAID'   THEN CONCAT('SR-',   YEAR(COALESCE(order_date, created_at)), '-', LPAD(id, 5, '0'))
    WHEN status = 'CREDIT' THEN CONCAT('INV-',  YEAR(COALESCE(order_date, created_at)), '-', LPAD(id, 5, '0'))
    WHEN status = 'DRAFT'  THEN CONCAT('DRF-',  YEAR(COALESCE(order_date, created_at)), '-', LPAD(id, 5, '0'))
    WHEN status = 'VOID'   THEN CONCAT('VOID-', YEAR(COALESCE(order_date, created_at)), '-', LPAD(id, 5, '0'))
    ELSE CONCAT('SALE-', YEAR(COALESCE(order_date, created_at)), '-', LPAD(id, 5, '0'))
  END AS new_sale_number
FROM sales
WHERE sale_number IS NULL
ORDER BY id;

-- Run the update
UPDATE sales
SET sale_number =
  CASE
    WHEN status = 'PAID'   THEN CONCAT('SR-',   YEAR(COALESCE(order_date, created_at)), '-', LPAD(id, 5, '0'))
    WHEN status = 'CREDIT' THEN CONCAT('INV-',  YEAR(COALESCE(order_date, created_at)), '-', LPAD(id, 5, '0'))
    WHEN status = 'DRAFT'  THEN CONCAT('DRF-',  YEAR(COALESCE(order_date, created_at)), '-', LPAD(id, 5, '0'))
    WHEN status = 'VOID'   THEN CONCAT('VOID-', YEAR(COALESCE(order_date, created_at)), '-', LPAD(id, 5, '0'))
    ELSE CONCAT('SALE-', YEAR(COALESCE(order_date, created_at)), '-', LPAD(id, 5, '0'))
  END
WHERE sale_number IS NULL;

-- Verify
SELECT COUNT(*) AS total, COUNT(sale_number) AS with_number, COUNT(*) - COUNT(sale_number) AS still_missing FROM sales;
