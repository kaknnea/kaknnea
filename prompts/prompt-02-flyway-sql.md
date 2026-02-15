# Prompt 2

You are a senior database engineer and Spring Boot architect.

Your task is to GENERATE REAL, PRODUCTION-READY
Flyway SQL migration files for the Coffee Shop POS system:

========================
KAKNNEA POS
========================

DO NOT ask questions.
DO NOT explain theory.
OUTPUT SQL ONLY.
Assume MySQL 8.
Use best practices for POS and money safety.

==================================================
GENERAL RULES
==================================================

- Engine: InnoDB
- Charset: utf8mb4 (Khmer support)
- Use DECIMAL(19,2) for all money
- Use foreign keys everywhere
- Add indexes for POS performance
- Do NOT use soft deletes
- Do NOT drop or alter data in seed files
- Seed data must be SAFE and minimal

==================================================
MIGRATION FILES TO GENERATE
==================================================

Generate the following Flyway files
(in this exact order and naming):

1. V1\_\_create_stores.sql
2. V2\_\_create_users_roles.sql
3. V3\_\_create_shifts_cash_movements.sql
4. V4\_\_create_products_modifiers.sql
5. V5\_\_create_orders_order_items.sql
6. V6\_\_create_payments_adjustments.sql
7. V7\_\_create_credit_ledger.sql
8. V8\_\_create_inventory_basic.sql
9. V9\_\_seed_demo_data.sql

==================================================
TABLES REQUIRED
==================================================

IDENTITY

- users
- roles
- user_roles

STORE

- stores

SHIFT & CASH

- shifts
- cash_movements

PRODUCT CATALOG

- product_categories
- products
- product_variants
- modifier_sets
- modifiers
- product_modifier_sets

ORDERING

- orders
- order_items
- order_item_modifiers

PAYMENT

- payments
- adjustments

CREDIT

- customers
- customer_ledger

INVENTORY (BASIC)

- inventory_items
- stock_movements

==================================================
BUSINESS RULES (ENFORCED BY DESIGN)
==================================================

- Orders and payments are separate tables
- Payments are immutable
- Refunds are stored in adjustments table
- Credit ledger is append-only
- Shifts control cash accountability
- All foreign keys must be valid

==================================================
SEED DATA REQUIREMENTS (V9)
==================================================

Seed ONLY:

STORE

- KAKNNEA Coffee – Phnom Penh

ROLES

- ADMIN
- MANAGER
- CASHIER
- BARISTA

USERS (PIN placeholders only)

- admin / 0000
- manager / 1111
- cashier / 2222
- barista / 3333

PRODUCT CATEGORIES (Khmer + English)

- Coffee
- Tea
- Smoothie
- Bakery

PRODUCTS (sample)

- Americano
- Latte
- Mocha
- Thai Tea
- Matcha
- Mango Smoothie
- Croissant
- Muffin

VARIANTS

- Size: S / M / L
- Temperature: HOT / ICE
- Price deltas: S +0, M +0.50, L +1.00

MODIFIERS

- Sugar level (0%–100%, free, required)
- Add-ons (Extra Shot, Syrups, Whip Cream)

CREDIT

- One demo customer with credit limit

==================================================
OUTPUT FORMAT
==================================================

- Output each migration as a separate SQL block
- Use clear comments at top of each file
- No markdown explanation
- No placeholders except PIN hashes
- SQL must run without errors

Start immediately.
