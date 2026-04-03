export type NavigationDomainId =
  | 'home'
  | 'create'
  | 'lists'
  | 'sales'
  | 'purchases'
  | 'products'
  | 'production'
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
    subtitle: 'PO · GRN · RFQ · Returns',
    icon: 'shopping_cart',
    accent: '#f59e0b',
    defaultOpen: false
  },
  {
    id: 'products',
    label: 'Inventory',
    subtitle: 'Product/Item · Inventory · Categories',
    icon: 'sell',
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
    id: 'reports',
    label: 'Reports',
    subtitle: 'Sales · Stock · Profit · Shifts',
    icon: 'assessment',
    accent: '#f97316',
    defaultOpen: false
  },
  {
    id: 'accounting',
    label: 'Accounting',
    subtitle: 'AR · AP · Cash · Finance',
    icon: 'account_balance',
    accent: '#06b6d4',
    defaultOpen: false
  },
  {
    id: 'tools',
    label: 'Tools',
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
    status: 'live',
    phase: 'Now',
    description: 'Create a new purchase order',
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
  // ── Sales ─────────────────────────────────────────────────────────────────
  {
    id: 'sales-pos',
    label: 'Point of Sale',
    icon: 'point_of_sale',
    domain: 'sales',
    path: '/pos',
    permission: 'POS_SALE',
    status: 'live',
    phase: 'Now',
    description: 'POS terminal — sell and process payments'
  },
  {
    id: 'sales-open-tickets',
    label: 'Draft Sale',
    icon: 'confirmation_number',
    domain: 'sales',
    path: '/draftsale',
    permission: 'POS_SALE',
    status: 'live',
    phase: 'Now',
    description: 'Unfinished orders saved as drafts'
  },
  {
    id: 'sales-orders',
    label: 'Sale/Invoice',
    icon: 'assignment',
    domain: 'sales',
    path: '/sales-orders',
    permission: 'POS_SALE',
    status: 'live',
    phase: 'Now',
    description: 'B2B sales orders — draft, confirm, deliver'
  },
  {
    id: 'sales-transactions',
    label: 'Transactions',
    icon: 'payments',
    domain: 'sales',
    path: '/salehistory',
    permission: 'POS_SALE',
    status: 'live',
    phase: 'Now',
    description: 'Completed sales, refunds and payment history',
    dashboardPriority: 11
  },
  {
    id: 'sales-deliveries',
    label: 'Deliveries',
    icon: 'local_shipping',
    domain: 'sales',
    path: '/delivery-notes',
    permission: 'POS_SALE',
    status: 'live',
    phase: 'Now',
    description: 'Delivery notes and outbound shipments'
  },

  // ── Purchases ─────────────────────────────────────────────────────────────
  {
    id: 'purchases-rfq',
    label: 'Request for Quote',
    icon: 'request_quote',
    domain: 'purchases',
    path: '/purchases/rfqs',
    permission: 'PURCHASE_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Price requests from vendors'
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
    description: 'Purchase order workflow and approvals'
  },
  {
    id: 'purchases-grn',
    label: 'Goods Receipt',
    icon: 'move_to_inbox',
    domain: 'purchases',
    path: '/purchases/receipts',
    permission: 'PURCHASE_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Receive and inspect incoming goods — stock moves here'
  },
  {
    id: 'purchases-bills',
    label: 'Supplier Bills',
    icon: 'description',
    domain: 'purchases',
    path: '/purchases/bills',
    permission: 'PURCHASE_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Supplier invoices that can also receive stock immediately'
  },
  {
    id: 'purchases-payments',
    label: 'Bill Payments',
    icon: 'payments',
    domain: 'purchases',
    path: '/purchases/payments',
    permission: 'PURCHASE_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Record payments against supplier bills'
  },
  {
    id: 'purchases-returns',
    label: 'Purchase Returns',
    icon: 'assignment_return',
    domain: 'purchases',
    path: '/purchases/returns',
    permission: 'PURCHASE_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Return goods to vendors — stock moves here'
  },

  // ── Products ──────────────────────────────────────────────────────────────
  {
    id: 'products-catalog',
    label: 'Product/Item',
    icon: 'sell',
    domain: 'products',
    path: '/products',
    permission: 'PRODUCT_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Items, prices, SKUs and barcodes'
  },
  {
    id: 'products-categories',
    label: 'Categories',
    icon: 'category',
    domain: 'products',
    path: '/categories',
    permission: 'PRODUCT_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Manage product categories'
  },
  {
    id: 'products-modifiers',
    label: 'Modifiers',
    icon: 'tune',
    domain: 'products',
    path: '/modifiers',
    permission: 'PRODUCT_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Add-ons, options and modifier groups'
  },
  {
    id: 'products-bundles',
    label: 'Bundles',
    icon: 'package_2',
    domain: 'products',
    path: '/composites',
    permission: 'PRODUCT_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Composite products, packages, sets'
  },
  {
    id: 'products-inventory',
    label: 'Inventory',
    icon: 'inventory',
    domain: 'products',
    path: '/inventory',
    permission: 'INVENTORY_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Stock levels, adjustments and counts',
    dashboardPriority: 5
  },
  {
    id: 'products-transfers',
    label: 'Stock Transfers',
    icon: 'swap_horiz',
    domain: 'products',
    path: '/transfers',
    permission: 'INVENTORY_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Transfer stock between branches'
  },
  {
    id: 'products-import-export',
    label: 'Import / Export',
    icon: 'import_export',
    domain: 'products',
    path: '/settings/import-export',
    permission: 'ADMIN',
    status: 'live',
    phase: 'Now',
    description: 'Bulk import/export via CSV'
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
    id: 'reports-sales',
    label: 'Sales Report',
    icon: 'bar_chart',
    domain: 'reports',
    path: '/reports',
    permission: 'REPORT_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Daily and monthly sales, revenue, margins',
    dashboardPriority: 12
  },
  {
    id: 'reports-sales-detail',
    label: 'Sales Detail',
    icon: 'receipt',
    domain: 'reports',
    path: '/reports/sales-detail',
    permission: 'REPORT_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Sales analysis by product, category, customer'
  },
  {
    id: 'reports-profit-loss',
    label: 'Profit & Loss',
    icon: 'trending_up',
    domain: 'reports',
    path: '/reports/owner-eod',
    permission: 'OWNER',
    status: 'live',
    phase: 'Now',
    description: 'Revenue, expenses and net profit'
  },
  {
    id: 'reports-inventory',
    label: 'Inventory Report',
    icon: 'inventory',
    domain: 'reports',
    path: '/reports/inventory',
    permission: 'INVENTORY_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Stock valuation, movement and low stock'
  },
  {
    id: 'reports-shifts',
    label: 'Shift Report',
    icon: 'schedule',
    domain: 'reports',
    path: '/reports/shifts',
    permission: 'REPORT_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Shift summary and payment breakdown'
  },
  {
    id: 'reports-day-end',
    label: 'Day-End Summary',
    icon: 'today',
    domain: 'reports',
    path: '/reports/day-end',
    permission: 'REPORT_VIEW',
    status: 'live',
    phase: 'Now',
    description: 'Daily closing, taxes and totals'
  },

  // ── Accounting ────────────────────────────────────────────────────────────
  {
    id: 'accounting-overview',
    label: 'Finance Overview',
    icon: 'account_balance',
    domain: 'accounting',
    path: '/finance',
    permission: 'ADMIN',
    status: 'live',
    phase: 'Now',
    description: 'Summary of AR, AP and financial status'
  },
  {
    id: 'accounting-ar',
    label: 'Accounts Receivable',
    icon: 'paid',
    domain: 'accounting',
    path: '/finance',
    queryParams: { tab: 'AR' },
    permission: 'CUSTOMER_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Customer credit, collections and aging'
  },
  {
    id: 'accounting-ap',
    label: 'Accounts Payable',
    icon: 'payments',
    domain: 'accounting',
    path: '/finance',
    queryParams: { tab: 'AP' },
    permission: 'PURCHASE_MANAGE',
    status: 'live',
    phase: 'Now',
    description: 'Supplier invoices, payments and aging'
  },
  {
    id: 'accounting-cash',
    label: 'Cash Drawer',
    icon: 'local_atm',
    domain: 'accounting',
    path: '/cashdrawer',
    permission: 'POS_SALE',
    status: 'live',
    phase: 'Now',
    description: 'Cash balance, cash in/out events'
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
