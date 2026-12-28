-- POS catalog pages filter active/sellable products and sort by name_en.
CREATE INDEX idx_products_active_sellable_name
    ON products (active, sellable, name_en);

-- Waiter/QR menu pages also filter that same catalog by category.
CREATE INDEX idx_products_active_sellable_category_name
    ON products (active, sellable, category_id, name_en);
