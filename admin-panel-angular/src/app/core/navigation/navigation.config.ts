export type NavigationDomainId =
  | 'home'
  | 'create'
  | 'lists'
  | 'sales'
  | 'purchases'
  | 'products'
  | 'production'
  | 'staff'
  | 'reports'
  | 'accounting'
  | 'tools';

export type NavigationStatus = 'live' | 'planned' | 'hidden';
export type NavigationPhase = 'Now' | 'Next' | 'Later';

export interface NavigationDomain {
  id: NavigationDomainId;
  label: string;
  subtitle: string;
  icon: string;
  accent: string;
  defaultOpen: boolean;
}

export interface NavigationItem {
  id: string;
  label: string;
  icon: string;
  domain: NavigationDomainId;
  section?: string;
  path?: string;
  queryParams?: Record<string, string>;
  permission?: string;
  status: NavigationStatus;
  phase: NavigationPhase;
  description: string;
  dashboardPriority?: number;
}

export const APP_NAV_DOMAINS: NavigationDomain[] = [
  {
    id: 'home',
    label: 'Home',
    subtitle: 'Dashboard & KPIs',
    icon: 'home',
    accent: '#6366f1',
    defaultOpen: true
  },
  {
    id: 'create',
    label: 'Create',
    subtitle: 'Quick actions',
    icon: 'add_circle',
    accent: '#10b981',
    defaultOpen: true
  },
  {
    id: 'lists',
    label: 'Lists',
    subtitle: 'Customers · Vendors · Products',
    icon: 'format_list_bulleted',
    accent: '#8b5cf6',
    defaultOpen: true
  },
  {
    id: 'sales',
    label: 'Sales',
    subtitle: 'POS · Orders · Transactions · Deliveries',
    icon: 'point_of_sale',
    accent: '#10b981',
    defaultOpen: true
  },
  {
    id: 'purchases',
    label: 'Purchases',
    subtitle: 'Vendors · Bills · Expenses · Reports',
    icon: 'shopping_cart',
    accent: '#f59e0b',
    defaultOpen: false
  },
  {
    id: 'products',
    label: 'Inventory',
    subtitle: 'Products · Stock · Warehouses',
    icon: 'inventory_2',
    accent: '#3b82f6',
    defaultOpen: false
  },
  {
    id: 'production',
    label: 'Production',
    subtitle: 'Orders · Recipes · Assembly',
    icon: 'precision_manufacturing',
    accent: '#84cc16',
    defaultOpen: false
  },
  {
    id: 'staff',
    label: 'Staff',
    subtitle: 'Employees · Payroll',
    icon: 'badge',
    accent: '#14b8a6',
    defaultOpen: false
  },
  {
    id: 'reports',
    label: 'Reports',
    subtitle: 'Daily · Sales · Cash · Stock · Profit',
    icon: 'assessment',
    accent: '#f97316',
    defaultOpen: false
  },
  {
    id: 'accounting',
    label: 'Other',
    subtitle: 'Income · Expenses',
    icon: 'account_balance',
    accent: '#06b6d4',
    defaultOpen: false
  },
  {
    id: 'tools',
    label: 'Setting',
    subtitle: 'Settings · Tax · Staff · Locations',
    icon: 'settings',
    accent: '#94a3b8',
    defaultOpen: false
  }
];

export const APP_NAV_ITEMS: NavigationItem[] = [

  // ── Home ──────────────────────────────────────────────────────────────────
  {
    id: 'home-dashboard',
    label: 'Dashboard',
    icon: 'dashboard',
    domain: 'home',
    path: '/pos',
    permission: 'POS_SALE',
    status: 'live',
    phase: 'Now',
    description: 'Overview, KPIs and quick shortcuts',
    dashboardPriority: 0
  },

  // ── Create ────────────────────────────────────────────────────────────────
  {
    id: 'create-sale',
    label: 'New Sale (POS)',
    icon: 'add_shopping_cart',
    domain: 'create',
    path: '/pos',
    permission: 'POS_SALE',
    status: 'live',
    phase: 'Now',
    description: 'Start a new POS transaction',
    dashboardPriority: 1
  },
  {
    id: 'create-sale-receipt',
    label: 'New Sale Receipt',
    icon: 'receipt',
    domain: 'create',
    path: '/sales-receipts/new',
    permission: 'POS_SALE',
    status: 'live',
    phase: 'Now',
    description: 'Create a paid sale receipt form'
  },
  {
    id: 'create-invoice',
    label: 'New Sale Invoice',
    icon: 'post_add',
    domain: 'create',
    path: '/sales-orders/new',
    permission: 'POS_SALE',
    status: 'live',
    phase: 'Now',
    description: 'Create a new sales order or invoice',
    dashboardPriority: 2
  },
  {
    id: 'create-customer',
    label: 'New Customer',
    icon: 'person_add',
    domain: 'create',
    path: '/customers/new',
    permission: 'CUSTOMER_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Add a new customer record',
    dashboardPriority: 3
  },
  {
    id: 'create-expense',
    label: 'New Expense',
    icon: 'receipt_long',
    domain: 'create',
    path: '/expenses',
    queryParams: { create: '1' },
    permission: 'EXPENSE_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Record a new business expense',
    dashboardPriority: 4
  },
  {
    id: 'create-product',
    label: 'New Product',
    icon: 'add_box',
    domain: 'create',
    path: '/products/new',
    permission: 'PRODUCT_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Add a new product to the catalog',
    dashboardPriority: 5
  },
  {
    id: 'create-purchase-order',
    label: 'New Purchase Order',
    icon: 'add_business',
    domain: 'create',
    path: '/purchases',
    queryParams: { tab: 'PO', create: '1' },
    permission: 'PURCHASE_MANAGE',
    status: 'hidden',
    phase: 'Now',
    description: 'Create a new purchase order',
    dashboardPriority: 6
  },
  {
    id: 'create-bill',
    label: 'New Bill',
    icon: 'description',
    domain: 'create',
    path: '/purchases/bills',
    queryParams: { create: '1' },
    permission: 'PURCHASE_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Create a new supplier bill',
    dashboardPriority: 6
  },
  {
    id: 'create-vendor',
    label: 'New Vendor',
    icon: 'storefront',
    domain: 'create',
    path: '/suppliers',
    queryParams: { create: '1' },
    permission: 'SUPPLIER_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Add a new vendor record',
    dashboardPriority: 7
  },

  // ── Lists ─────────────────────────────────────────────────────────────────
  {
    id: 'lists-customers',
    label: 'Customers',
    icon: 'people',
    domain: 'lists',
    path: '/customers',
    permission: 'CUSTOMER_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Customer directory',
    dashboardPriority: 10
  },
  {
    id: 'lists-vendors',
    label: 'Vendors',
    icon: 'domain',
    domain: 'lists',
    path: '/suppliers',
    permission: 'SUPPLIER_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Supplier and vendor directory',
    dashboardPriority: 9
  },
  {
    id: 'lists-products',
    label: 'Products & Services',
    icon: 'sell',
    domain: 'lists',
    path: '/products',
    permission: 'PRODUCT_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Full product and service catalog'
  },
  {
    id: 'lists-balance-invoices',
    label: 'Balance Invoices',
    icon: 'account_balance_wallet',
    domain: 'lists',
    path: '/sales-invoices',
    queryParams: { view: 'balance' },
    permission: 'POS_SALE',
    status: 'live',
    phase: 'Now',
    description: 'Invoices with outstanding balances only'
  },
  // ── Sales ─────────────────────────────────────────────────────────────────
  {
    id: 'sales-receipts',
    label: 'Sale Receipts',
    icon: 'receipt_long',
    domain: 'sales',
    path: '/sales-receipts',
    permission: 'POS_SALE',
    status: 'live',
    phase: 'Now',
    description: 'Paid sales receipts where cash was received'
  },
  {
    id: 'sales-orders',
    label: 'Sales Orders',
    icon: 'assignment',
    domain: 'sales',
    section: 'Orders',
    path: '/sales-orders',
    permission: 'POS_SALE',
    status: 'live',
    phase: 'Now',
    description: 'Pending orders, quotes and drafts'
  },
  {
    id: 'sales-invoices-list',
    label: 'Invoices',
    icon: 'receipt',
    domain: 'sales',
    section: 'Orders',
    path: '/sales-invoices',
    permission: 'POS_SALE',
    status: 'live',
    phase: 'Now',
    description: 'Confirmed invoices with payment tracking'
  },
  {
    id: 'sales-estimates',
    label: 'Quotations',
    icon: 'description',
    domain: 'sales',
    section: 'Orders',
    path: '/estimates',
    permission: 'POS_SALE',
    status: 'live',
    phase: 'Now',
    description: 'Quotations sent to customers for approval'
  },
  {
    id: 'sales-invoice-transactions',
    label: 'Sale Invoices',
    icon: 'request_quote',
    domain: 'sales',
    section: 'Other',
    path: '/sales-invoice-transactions',
    permission: 'POS_SALE',
    status: 'live',
    phase: 'Now',
    description: 'Unpaid and credit sale invoices that affect customer balance'
  },
  {
    id: 'sales-repayments',
    label: 'Receive Payments',
    icon: 'add_card',
    domain: 'sales',
    section: 'Payments',
    path: '/sales-payments/new',
    permission: 'POS_SALE',
    status: 'live',
    phase: 'Now',
    description: 'Receive and review payments collected against sale invoices'
  },
  {
    id: 'sales-customer-repayments',
    label: 'Customer Repayments',
    icon: 'payments',
    domain: 'sales',
    section: 'Payments',
    path: '/sales-payments',
    permission: 'POS_SALE',
    status: 'live',
    phase: 'Now',
    description: 'Customer payment history with invoice and receipt links'
  },
  {
    id: 'sales-refunds',
    label: 'Refunds',
    icon: 'undo',
    domain: 'sales',
    section: 'Other',
    path: '/sales-refunds',
    permission: 'POS_SALE',
    status: 'live',
    phase: 'Now',
    description: 'Refunded and partially refunded sales'
  },
  {
    id: 'sales-transactions',
    label: 'All Sales Activity',
    icon: 'payments',
    domain: 'sales',
    path: '/sales-transactions',
    permission: 'POS_SALE',
    status: 'hidden',
    phase: 'Now',
    description: 'Receipts, invoices, payments, refunds, voids and drafts',
    dashboardPriority: 11
  },
  {
    id: 'sales-deliveries',
    label: 'Deliveries',
    icon: 'local_shipping',
    domain: 'sales',
    path: '/delivery-notes',
    permission: 'POS_SALE',
    status: 'hidden',
    phase: 'Now',
    description: 'Delivery notes and outbound shipments'
  },
  {
    id: 'sales-recurring',
    label: 'Recurring Invoices',
    icon: 'sync_alt',
    domain: 'sales',
    path: '/recurring-invoices',
    permission: 'POS_SALE',
    status: 'live',
    phase: 'Now',
    description: 'Subscriptions, memberships and auto-billing'
  },

  // ── Purchases ─────────────────────────────────────────────────────────────
  {
    id: 'purchases-vendors',
    label: 'Vendor List',
    icon: 'storefront',
    domain: 'purchases',
    path: '/suppliers',
    permission: 'SUPPLIER_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Supplier directory'
  },
  {
    id: 'purchases-po',
    label: 'Purchase Orders',
    icon: 'list_alt',
    domain: 'purchases',
    path: '/purchases/orders',
    permission: 'PURCHASE_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Ask supplier for items'
  },
  {
    id: 'purchases-bills',
    label: 'Bills',
    icon: 'description',
    domain: 'purchases',
    path: '/purchases/bills',
    permission: 'PURCHASE_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'We owe supplier'
  },
  {
    id: 'purchases-expenses',
    label: 'Expenses',
    icon: 'receipt_long',
    domain: 'purchases',
    path: '/expenses',
    permission: 'EXPENSE_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Already paid'
  },
  {
    id: 'purchases-payments',
    label: 'Pay Bills',
    icon: 'payments',
    domain: 'purchases',
    path: '/purchases/payments',
    permission: 'PURCHASE_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Pay supplier debt'
  },
  {
    id: 'purchases-vendor-credits',
    label: 'Vendor Credits',
    icon: 'assignment_return',
    domain: 'purchases',
    path: '/purchases/returns',
    permission: 'PURCHASE_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Supplier refund'
  },
  {
    id: 'purchases-recurring-expenses',
    label: 'Recurring Expenses',
    icon: 'event_repeat',
    domain: 'purchases',
    path: '/expenses',
    queryParams: { recurring: '1' },
    permission: 'EXPENSE_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Auto monthly expenses'
  },
  {
    id: 'purchases-contractors',
    label: '1099 Contractors',
    icon: 'badge',
    domain: 'purchases',
    path: '/suppliers',
    queryParams: { type: 'contractor' },
    permission: 'SUPPLIER_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Freelancers/subcontractors'
  },
  {
    id: 'purchases-vendor-reports',
    label: 'Vendor Reports',
    icon: 'assessment',
    domain: 'purchases',
    path: '/reports/purchase-summary',
    permission: 'REPORT_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Supplier reports'
  },

  // ── Inventory ─────────────────────────────────────────────────────────────
  {
    id: 'inventory-dashboard',
    label: 'Dashboard',
    icon: 'dashboard',
    domain: 'products',
    section: 'Inventory',
    path: '/inventory',
    permission: 'INVENTORY_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Daily stock dashboard, value, low stock, and movement totals',
    dashboardPriority: 5
  },
  {
    id: 'inventory-product-list',
    label: 'Product List',
    icon: 'sell',
    domain: 'products',
    section: 'Products',
    path: '/products',
    permission: 'PRODUCT_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Items, prices, SKUs, units, and stock behavior'
  },
  {
    id: 'inventory-categories',
    label: 'Categories',
    icon: 'category',
    domain: 'products',
    section: 'Products',
    path: '/categories',
    permission: 'PRODUCT_MANAGE',
    status: 'hidden',
    phase: 'Now',
    description: 'Manage product categories'
  },
  {
    id: 'inventory-brands',
    label: 'Brands',
    icon: 'storefront',
    domain: 'products',
    section: 'Products',
    path: '/products',
    queryParams: { view: 'brands' },
    permission: 'PRODUCT_MANAGE',
    status: 'hidden',
    phase: 'Now',
    description: 'Brand or supplier-style item grouping for day-to-day search'
  },
  {
    id: 'inventory-units',
    label: 'Units',
    icon: 'straighten',
    domain: 'products',
    section: 'Products',
    path: '/settings/units',
    permission: 'ADMIN',
    status: 'live',
    phase: 'Now',
    description: 'Sale, purchase, and stock units'
  },
  {
    id: 'inventory-barcode',
    label: 'Barcode',
    icon: 'confirmation_number',
    domain: 'products',
    section: 'Products',
    path: '/products',
    queryParams: { view: 'barcode' },
    permission: 'PRODUCT_MANAGE',
    status: 'hidden',
    phase: 'Now',
    description: 'Barcode-ready item setup and lookup'
  },
  {
    id: 'inventory-stock-in',
    label: 'Stock In',
    icon: 'add_box',
    domain: 'products',
    section: 'Transactions',
    path: '/inventory/stock-levels',
    queryParams: { action: 'stock-in' },
    permission: 'INVENTORY_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Receive manual stock or opening quantities'
  },
  {
    id: 'inventory-stock-out',
    label: 'Stock Out',
    icon: 'remove',
    domain: 'products',
    section: 'Transactions',
    path: '/inventory/stock-levels',
    queryParams: { action: 'stock-out' },
    permission: 'INVENTORY_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Record non-sale stock usage, damage, or loss'
  },
  {
    id: 'inventory-adjustments',
    label: 'Adjustments',
    icon: 'tune',
    domain: 'products',
    section: 'Transactions',
    path: '/inventory/stock-adjustments',
    permission: 'INVENTORY_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Post corrections with reasons and audit history'
  },
  {
    id: 'inventory-transfers',
    label: 'Transfers',
    icon: 'swap_horiz',
    domain: 'products',
    section: 'Transactions',
    path: '/transfers',
    permission: 'INVENTORY_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Transfer stock between branches'
  },
  {
    id: 'inventory-stock-count',
    label: 'Stock Count',
    icon: 'check_circle',
    domain: 'products',
    section: 'Transactions',
    path: '/inventory/count',
    permission: 'INVENTORY_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Physical count sessions and variance posting'
  },
  {
    id: 'inventory-warehouses',
    label: 'Warehouses',
    icon: 'store',
    domain: 'products',
    section: 'Warehouses',
    path: '/stores',
    permission: 'ADMIN',
    status: 'live',
    phase: 'Now',
    description: 'Stores, branches, and warehouse locations'
  },
  {
    id: 'inventory-settings',
    label: 'Settings',
    icon: 'settings',
    domain: 'products',
    section: 'Settings',
    path: '/settings/import-export',
    permission: 'ADMIN',
    status: 'hidden',
    phase: 'Now',
    description: 'Inventory import/export and stock setup tools'
  },

  // ── Production ────────────────────────────────────────────────────────────
  {
    id: 'production-orders',
    label: 'Production Orders',
    icon: 'precision_manufacturing',
    domain: 'production',
    path: '/production',
    permission: 'INVENTORY_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Manufacturing and assembly orders',
    dashboardPriority: 6
  },
  {
    id: 'production-recipes',
    label: 'Recipes & BOM',
    icon: 'menu_book',
    domain: 'production',
    path: '/production',
    queryParams: { tab: 'recipes' },
    permission: 'INVENTORY_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Bill of materials and production recipes'
  },

  // ── Reports ───────────────────────────────────────────────────────────────
  {
    id: 'reports-center',
    label: 'Reports Center',
    icon: 'dashboard_customize',
    domain: 'reports',
    section: 'Daily',
    path: '/reports',
    permission: 'REPORT_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Open the full report directory grouped by daily business use'
  },
  {
    id: 'reports-day-end',
    label: 'Day-End Summary',
    icon: 'today',
    domain: 'reports',
    section: 'Daily',
    path: '/reports/day-end',
    permission: 'REPORT_VIEW',
    status: 'hidden',
    phase: 'Now',
    description: 'Daily closing, taxes and totals'
  },
  {
    id: 'reports-shifts',
    label: 'Shift Report',
    icon: 'schedule',
    domain: 'reports',
    section: 'Daily',
    path: '/reports/shifts',
    permission: 'REPORT_VIEW',
    status: 'hidden',
    phase: 'Now',
    description: 'Shift summary and payment breakdown'
  },
  {
    id: 'reports-sales',
    label: 'Sales Summary',
    icon: 'bar_chart',
    domain: 'reports',
    section: 'Sales',
    path: '/reports/sales-summary',
    permission: 'REPORT_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Daily and monthly sales totals, discounts and tax',
    dashboardPriority: 12
  },
  {
    id: 'reports-sales-detail',
    label: 'Sales Detail',
    icon: 'receipt',
    domain: 'reports',
    section: 'Sales',
    path: '/reports/sales-detail',
    permission: 'REPORT_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Sales analysis by product, category, customer'
  },
  {
    id: 'reports-customer-list',
    label: 'Customer List',
    icon: 'groups',
    domain: 'reports',
    section: 'Cash & Customers',
    path: '/customers',
    permission: 'CUSTOMER_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Customer directory with contacts, status, and balances'
  },
  {
    id: 'reports-customer-sales',
    label: 'Customer Sales',
    icon: 'bar_chart',
    domain: 'reports',
    section: 'Cash & Customers',
    path: '/reports/customer-sales',
    permission: 'REPORT_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Sales totals, payments, and balances by customer'
  },
  {
    id: 'reports-customer-outstanding',
    label: 'Outstanding Report',
    icon: 'account_balance_wallet',
    domain: 'reports',
    section: 'Cash & Customers',
    path: '/reports/customer-outstanding',
    permission: 'REPORT_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Open customer balances, receivables, and aging follow-up'
  },
  {
    id: 'reports-customer-statement',
    label: 'Customer Statement',
    icon: 'article',
    domain: 'reports',
    section: 'Cash & Customers',
    path: '/reports/customer-statement',
    permission: 'REPORT_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Full customer transaction history with debit, credit, and running balance'
  },
  {
    id: 'reports-received-payments',
    label: 'Customer Payment Report',
    icon: 'account_balance_wallet',
    domain: 'reports',
    section: 'Cash & Customers',
    path: '/reports/payment-in-out',
    queryParams: { view: 'received', direction: 'IN' },
    permission: 'REPORT_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Customer receipt and collection tracking by payment method'
  },
  {
    id: 'reports-customer-aging',
    label: 'Aging Report',
    icon: 'schedule',
    domain: 'reports',
    section: 'Cash & Customers',
    path: '/reports/customer-aging',
    permission: 'REPORT_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Customer receivables by current, 30, 60, and 90+ day aging buckets'
  },
  {
    id: 'reports-top-customers',
    label: 'Top Customers',
    icon: 'emoji_events',
    domain: 'reports',
    section: 'Cash & Customers',
    path: '/reports/top-customers',
    permission: 'REPORT_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Highest purchasing customers for sales strategy and rewards'
  },
  {
    id: 'reports-customer-collection',
    label: 'Collection Report',
    icon: 'payments',
    domain: 'reports',
    section: 'Cash & Customers',
    path: '/reports/customer-collection',
    permission: 'REPORT_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Due amount, collected amount, and remaining balance by customer'
  },
  {
    id: 'reports-payment-in-out',
    label: 'Payment In / Out',
    icon: 'payments',
    domain: 'reports',
    section: 'Cash & Customers',
    path: '/reports/payment-in-out',
    permission: 'REPORT_VIEW',
    status: 'hidden',
    phase: 'Now',
    description: 'Incoming customer payments and outgoing supplier payments'
  },
  {
    id: 'reports-customer-return',
    label: 'Customer Returns',
    icon: 'undo',
    domain: 'reports',
    section: 'Cash & Customers',
    path: '/reports/customer-return',
    permission: 'REPORT_VIEW',
    status: 'hidden',
    phase: 'Now',
    description: 'Returned customer sales by product, quantity, and value'
  },
  {
    id: 'reports-customer-activity',
    label: 'Customer Activity',
    icon: 'contacts',
    domain: 'reports',
    section: 'Cash & Customers',
    path: '/reports/customer-activity',
    permission: 'REPORT_VIEW',
    status: 'hidden',
    phase: 'Now',
    description: 'Last purchase, payment, and contact dates for CRM follow-up'
  },
  {
    id: 'reports-customer-profitability',
    label: 'Customer Profitability',
    icon: 'trending_up',
    domain: 'reports',
    section: 'Cash & Customers',
    path: '/reports/customer-profitability',
    permission: 'REPORT_VIEW',
    status: 'hidden',
    phase: 'Now',
    description: 'Revenue, cost, and gross profit by customer'
  },
  {
    id: 'reports-customer-credit-limit',
    label: 'Customer Credit Limit',
    icon: 'credit_score',
    domain: 'reports',
    section: 'Cash & Customers',
    path: '/reports/customer-credit-limit',
    permission: 'REPORT_VIEW',
    status: 'hidden',
    phase: 'Now',
    description: 'Credit limit usage, used balance, and available credit by customer'
  },
  {
    id: 'reports-customer-sales-trend',
    label: 'Customer Sales Trend',
    icon: 'show_chart',
    domain: 'reports',
    section: 'Cash & Customers',
    path: '/reports/customer-sales-trend',
    permission: 'REPORT_VIEW',
    status: 'hidden',
    phase: 'Now',
    description: 'Monthly customer purchase trends for growth analysis'
  },
  {
    id: 'reports-inactive-customers',
    label: 'Inactive Customers',
    icon: 'person_off',
    domain: 'reports',
    section: 'Cash & Customers',
    path: '/reports/inactive-customers',
    permission: 'REPORT_VIEW',
    status: 'hidden',
    phase: 'Now',
    description: 'Customers without recent purchases for sales reactivation campaigns'
  },
  {
    id: 'reports-customer-geographic',
    label: 'Customer Geographic',
    icon: 'map',
    domain: 'reports',
    section: 'Cash & Customers',
    path: '/reports/customer-geographic',
    permission: 'REPORT_VIEW',
    status: 'hidden',
    phase: 'Now',
    description: 'Sales by customer area or location for expansion planning'
  },
  {
    id: 'reports-inventory',
    label: 'Inventory Report',
    icon: 'inventory',
    domain: 'reports',
    section: 'Inventory',
    path: '/reports/stock-summary',
    permission: 'INVENTORY_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Current stock on hand, value and low-stock status'
  },
  {
    id: 'inventory-report-valuation',
    label: 'Valuation',
    icon: 'paid',
    domain: 'reports',
    section: 'Inventory',
    path: '/reports/inventory-valuation',
    permission: 'INVENTORY_MANAGE',
    status: 'hidden',
    phase: 'Now',
    description: 'Current inventory value by item and warehouse'
  },
  {
    id: 'inventory-report-movement',
    label: 'Movement',
    icon: 'list_alt',
    domain: 'reports',
    section: 'Inventory',
    path: '/reports/stock-movement',
    permission: 'INVENTORY_MANAGE',
    status: 'hidden',
    phase: 'Now',
    description: 'Stock movement audit trail'
  },
  {
    id: 'inventory-report-low-stock',
    label: 'Low Stock',
    icon: 'warning',
    domain: 'reports',
    section: 'Inventory',
    path: '/reports/low-stock',
    permission: 'INVENTORY_MANAGE',
    status: 'hidden',
    phase: 'Now',
    description: 'Items at or below reorder level'
  },
  {
    id: 'inventory-report-fast-moving',
    label: 'Fast / Slow Moving',
    icon: 'trending_up',
    domain: 'reports',
    section: 'Inventory',
    path: '/reports/fast-slow-moving',
    permission: 'REPORT_VIEW',
    status: 'hidden',
    phase: 'Now',
    description: 'Best selling, slow-moving and dead-stock risk products'
  },
  {
    id: 'inventory-report-out-of-stock',
    label: 'Out of Stock',
    icon: 'block',
    domain: 'reports',
    section: 'Inventory',
    path: '/reports/out-of-stock',
    permission: 'INVENTORY_MANAGE',
    status: 'hidden',
    phase: 'Now',
    description: 'Products with zero available quantity'
  },
  {
    id: 'inventory-report-variance',
    label: 'Stock Count Variance',
    icon: 'difference',
    domain: 'reports',
    section: 'Inventory',
    path: '/reports/inventory-variance',
    permission: 'REPORT_VIEW',
    status: 'hidden',
    phase: 'Now',
    description: 'Physical count compared with system quantity'
  },
  {
    id: 'inventory-report-transfer',
    label: 'Warehouse Transfer',
    icon: 'sync_alt',
    domain: 'reports',
    section: 'Inventory',
    path: '/reports/warehouse-transfer',
    permission: 'INVENTORY_MANAGE',
    status: 'hidden',
    phase: 'Now',
    description: 'Transfers between warehouses with quantity and status'
  },
  {
    id: 'reports-purchase-summary',
    label: 'Purchase Summary',
    icon: 'shopping_cart',
    domain: 'reports',
    section: 'Purchases',
    path: '/reports/purchase-summary',
    permission: 'REPORT_VIEW',
    status: 'hidden',
    phase: 'Now',
    description: 'Purchase orders, receiving, supplier bills, and open procurement exposure'
  },
  {
    id: 'reports-vendor-list',
    label: 'Vendor List',
    icon: 'storefront',
    domain: 'reports',
    section: 'Purchases',
    path: '/reports/vendor-list',
    permission: 'REPORT_VIEW',
    status: 'hidden',
    phase: 'Now',
    description: 'Supplier directory with vendor code, contact, type, and status'
  },
  {
    id: 'reports-purchases-by-vendor',
    label: 'Purchases by Vendor',
    icon: 'shopping_cart',
    domain: 'reports',
    section: 'Purchases',
    path: '/reports/purchases-by-vendor',
    permission: 'REPORT_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Purchase totals, payments, and outstanding balances by vendor'
  },
  {
    id: 'reports-outstanding-bills',
    label: 'Outstanding Bills',
    icon: 'request_quote',
    domain: 'reports',
    section: 'Purchases',
    path: '/reports/vendor-outstanding',
    permission: 'REPORT_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Unpaid supplier bills with due dates and outstanding balances'
  },
  {
    id: 'reports-vendor-statement',
    label: 'Vendor Statement',
    icon: 'article',
    domain: 'reports',
    section: 'Purchases',
    path: '/suppliers',
    permission: 'REPORT_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Open vendor account detail and purchase ledger context'
  },
  {
    id: 'reports-vendor-payment',
    label: 'Vendor Payment Report',
    icon: 'account_balance_wallet',
    domain: 'reports',
    section: 'Purchases',
    path: '/reports/payment-in-out',
    queryParams: { direction: 'OUT' },
    permission: 'REPORT_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Outgoing supplier payments by method and vendor'
  },
  {
    id: 'reports-vendor-aging',
    label: 'Vendor Aging',
    icon: 'schedule',
    domain: 'reports',
    section: 'Purchases',
    path: '/reports/vendor-aging',
    permission: 'REPORT_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Supplier payables grouped by aging buckets'
  },
  {
    id: 'reports-purchase-return',
    label: 'Purchase Return Report',
    icon: 'undo',
    domain: 'reports',
    section: 'Purchases',
    path: '/purchases/returns',
    permission: 'REPORT_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Purchase returns and supplier return workflow'
  },
  {
    id: 'reports-top-vendors',
    label: 'Top Vendors',
    icon: 'emoji_events',
    domain: 'reports',
    section: 'Purchases',
    path: '/reports/top-vendors',
    permission: 'REPORT_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Highest value vendors by purchase volume'
  },
  {
    id: 'reports-expense',
    label: 'Expense Report',
    icon: 'receipt_long',
    domain: 'reports',
    section: 'Expenses & Profit',
    path: '/reports/expense',
    permission: 'REPORT_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Expense entries, approval status, category totals, and payment method mix'
  },
  {
    id: 'reports-other-income',
    label: 'Other Income',
    icon: 'add_business',
    domain: 'reports',
    section: 'Expenses & Profit',
    path: '/other-income',
    permission: 'REPORTS_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Record and review non-sales income like rent, interest, rebates, and one-off income'
  },
  {
    id: 'reports-profit-loss',
    label: 'Profit & Loss',
    icon: 'trending_up',
    domain: 'reports',
    section: 'Expenses & Profit',
    path: '/reports/profit-loss',
    permission: 'OWNER',
    status: 'live',
    phase: 'Now',
    description: 'Revenue, expenses and net profit'
  },
  {
    id: 'reports-audit-trail',
    label: 'Audit Trail',
    icon: 'manage_search',
    domain: 'reports',
    section: 'Audit & Logs',
    path: '/reports/audit-trail',
    permission: 'REPORT_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Who changed what, when, and in which module'
  },
  {
    id: 'reports-login-history',
    label: 'Login History',
    icon: 'login',
    domain: 'reports',
    section: 'Audit & Logs',
    path: '/reports/login-history',
    permission: 'REPORT_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Successful and failed login activity by user and device'
  },
  {
    id: 'reports-stock-adjustment-report',
    label: 'Stock Adjustment',
    icon: 'tune',
    domain: 'reports',
    section: 'Audit & Logs',
    path: '/reports/stock-adjustment-report',
    permission: 'REPORT_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Manual stock corrections with reason and difference'
  },
  {
    id: 'reports-stock-count-variance',
    label: 'Stock Count Variance',
    icon: 'difference',
    domain: 'reports',
    section: 'Audit & Logs',
    path: '/reports/stock-count-variance',
    permission: 'REPORT_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Physical count compared with system quantity'
  },
  {
    id: 'reports-error-log',
    label: 'Error Log',
    icon: 'error',
    domain: 'reports',
    section: 'Audit & Logs',
    path: '/reports/error-log',
    permission: 'REPORT_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'System error events captured for troubleshooting'
  },

  // ── Accounting ────────────────────────────────────────────────────────────
  {
    id: 'staff-employees',
    label: 'Employees',
    icon: 'badge',
    domain: 'staff',
    section: 'Operations',
    path: '/employees',
    permission: 'EMPLOYEE_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Employee profiles, expenses, advances, and loans',
    dashboardPriority: 14
  },
  {
    id: 'staff-payroll',
    label: 'Payroll',
    icon: 'payments',
    domain: 'staff',
    section: 'Operations',
    path: '/payroll',
    permission: 'PAYROLL_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Run simple payroll and employee deductions'
  },
  {
    id: 'staff-expenses',
    label: 'Employee Expenses',
    icon: 'receipt_long',
    domain: 'staff',
    section: 'Operations',
    path: '/employee-expenses',
    permission: 'EMPLOYEE_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Record, approve, and pay reimbursable employee expenses'
  },
  {
    id: 'staff-advances',
    label: 'Advances / Loans',
    icon: 'payments',
    domain: 'staff',
    section: 'Operations',
    path: '/employee-advances',
    permission: 'EMPLOYEE_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Track staff advances, loans, repayments, and remaining balances'
  },
  {
    id: 'staff-add-employee',
    label: 'Add Employee',
    icon: 'person_add',
    domain: 'staff',
    section: 'Quick Actions',
    path: '/employees/new',
    permission: 'EMPLOYEE_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Create a new employee profile'
  },
  {
    id: 'staff-new-payroll',
    label: 'New Payroll Run',
    icon: 'playlist_add',
    domain: 'staff',
    section: 'Quick Actions',
    path: '/payroll/new',
    permission: 'PAYROLL_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Start a payroll run for the selected pay period'
  },
  {
    id: 'staff-new-advance',
    label: 'New Advance / Loan',
    icon: 'add_card',
    domain: 'staff',
    section: 'Quick Actions',
    path: '/employee-advances/new',
    permission: 'EMPLOYEE_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Create a new employee advance or installment loan'
  },
  {
    id: 'staff-report-employee-master',
    label: 'Employee Master Report',
    icon: 'assignment_ind',
    domain: 'staff',
    section: 'Reports',
    path: '/reports/employee-master',
    permission: 'EMPLOYEE_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Employee directory report with salary and status'
  },
  {
    id: 'staff-report-payroll-cost',
    label: 'Salary Cost Report',
    icon: 'account_balance',
    domain: 'staff',
    section: 'Reports',
    path: '/reports/department-salary-cost',
    permission: 'PAYROLL_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Payroll cost by department'
  },
  {
    id: 'staff-report-loans',
    label: 'Loan Report',
    icon: 'request_quote',
    domain: 'staff',
    section: 'Reports',
    path: '/reports/employee-loan',
    permission: 'EMPLOYEE_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Employee advances and loan balances'
  },
  {
    id: 'staff-report-expenses',
    label: 'Expense Report',
    icon: 'summarize',
    domain: 'staff',
    section: 'Reports',
    path: '/reports/employee-expense',
    permission: 'EMPLOYEE_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Employee expense claims and reimbursements'
  },

  // ── Accounting ────────────────────────────────────────────────────────────
  {
    id: 'accounting-income',
    label: 'Other Income',
    icon: 'trending_up',
    domain: 'accounting',
    path: '/other-income',
    permission: 'REPORTS_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Record non-sales income like rent, interest, rebates, and one-off income'
  },
  {
    id: 'accounting-expenses',
    label: 'Expenses',
    icon: 'receipt_long',
    domain: 'accounting',
    path: '/expenses',
    permission: 'EXPENSE_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Track and approve business expenses'
  },

  // ── Tools ─────────────────────────────────────────────────────────────────
  {
    id: 'tools-general',
    label: 'General Settings',
    icon: 'settings',
    domain: 'tools',
    path: '/settings/general',
    permission: 'ADMIN',
    status: 'live',
    phase: 'Now',
    description: 'Store name, hours and currency'
  },
  {
    id: 'tools-company',
    label: 'Company Profile',
    icon: 'business',
    domain: 'tools',
    path: '/settings/company-profile',
    permission: 'ADMIN',
    status: 'live',
    phase: 'Now',
    description: 'Company info, logo and contact'
  },
  {
    id: 'tools-tax',
    label: 'Tax Center',
    icon: 'percent',
    domain: 'tools',
    path: '/settings/tax',
    permission: 'ADMIN',
    status: 'live',
    phase: 'Now',
    description: 'VAT and tax configuration'
  },
  {
    id: 'tools-payment-methods',
    label: 'Payment Methods',
    icon: 'credit_card',
    domain: 'tools',
    path: '/settings/payment-methods',
    permission: 'ADMIN',
    status: 'live',
    phase: 'Now',
    description: 'CASH · CARD · KHQR · ABA · WING'
  },
  {
    id: 'tools-currencies',
    label: 'Currencies',
    icon: 'currency_exchange',
    domain: 'tools',
    path: '/settings/currencies',
    permission: 'ADMIN',
    status: 'live',
    phase: 'Now',
    description: 'Multi-currency and exchange rates'
  },
  {
    id: 'tools-units',
    label: 'Units of Measure',
    icon: 'straighten',
    domain: 'tools',
    path: '/settings/units',
    permission: 'ADMIN',
    status: 'live',
    phase: 'Now',
    description: 'Measurement units and conversions'
  },
  {
    id: 'tools-pos-layout',
    label: 'POS Layout',
    icon: 'view_quilt',
    domain: 'tools',
    path: '/settings/pos-layout',
    permission: 'ADMIN',
    status: 'live',
    phase: 'Now',
    description: 'POS screen layout and product sorting'
  },
  {
    id: 'tools-printers',
    label: 'Printers',
    icon: 'print',
    domain: 'tools',
    path: '/settings/printers',
    permission: 'ADMIN',
    status: 'live',
    phase: 'Now',
    description: 'Thermal printer settings'
  },
  {
    id: 'tools-users',
    label: 'Users & Roles',
    icon: 'manage_accounts',
    domain: 'tools',
    path: '/users',
    permission: 'ADMIN',
    status: 'live',
    phase: 'Now',
    description: 'Staff management and permissions',
    dashboardPriority: 13
  },
  {
    id: 'tools-shifts',
    label: 'Shifts',
    icon: 'timer',
    domain: 'tools',
    path: '/shifts',
    permission: 'POS_SALE',
    status: 'live',
    phase: 'Now',
    description: 'Open/close shifts and history'
  },
  {
    id: 'tools-branches',
    label: 'Branches',
    icon: 'store',
    domain: 'tools',
    path: '/stores',
    permission: 'ADMIN',
    status: 'live',
    phase: 'Now',
    description: 'Branch and location management'
  },
  {
    id: 'tools-tables',
    label: 'Tables',
    icon: 'table_restaurant',
    domain: 'tools',
    path: '/tables',
    permission: 'ADMIN',
    status: 'live',
    phase: 'Now',
    description: 'Dine-in table management'
  }
];
