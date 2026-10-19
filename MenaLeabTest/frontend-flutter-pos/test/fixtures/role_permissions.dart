/// The permissions each seeded role holds after the roles release (V164/V165/V166), for widget tests that need a signed-in user
/// "as a cashier" or "as a manager". Mirrors `release-prep/ROLES_PERMISSIONS_DESIGN.md` section 3. The app itself never looks at
/// role names: tests pick the permissions through the role only to stay readable.
library;

const List<String> _allPermissions = <String>[
  'POS_SALE', 'PAYMENT_PROCESS', 'VOID_SALE', 'POS_REFUND', 'DISCOUNT_APPLY', 'DISCOUNT_OVER_LIMIT', 'PRICE_OVERRIDE',
  'COST_VIEW', 'SHIFT_OPEN', 'SHIFT_CLOSE', 'SHIFT_MANAGE', 'CASH_EVENT', 'HELD_TICKET_RELEASE', 'DINING_SESSION_VIEW',
  'DINING_SESSION_MANAGE', 'RESERVATION_VIEW', 'RESERVATION_MANAGE', 'KITCHEN_OPERATE', 'CUSTOMER_MANAGE', 'CUSTOMER_VIEW',
  'CUSTOMER_CREDIT_MANAGE', 'DISCOUNT_MANAGE', 'LOYALTY_MANAGE', 'PRODUCT_MANAGE', 'CATEGORY_MANAGE', 'MODIFIER_MANAGE',
  'TABLE_MANAGE', 'INVENTORY_MANAGE', 'INVENTORY_ADJUST', 'TRANSFER_MANAGE', 'PURCHASE_MANAGE', 'SUPPLIER_MANAGE',
  'EXPENSE_MANAGE', 'EXPENSE_VIEW', 'REPORTS_VIEW', 'ORDER_AUDIT_VIEW', 'OWNER_REPORT_VIEW', 'EMPLOYEE_VIEW',
  'EMPLOYEE_MANAGE', 'PAYROLL_VIEW', 'PAYROLL_MANAGE', 'USERS_MANAGE', 'ROLE_MANAGE', 'STORE_MANAGE', 'SETTINGS_MANAGE',
];

const List<String> kOwnerPermissions = _allPermissions;

const List<String> kManagerPermissions = <String>[
    'POS_SALE', 'PAYMENT_PROCESS', 'VOID_SALE', 'POS_REFUND', 'DISCOUNT_APPLY', 'DISCOUNT_OVER_LIMIT', 'PRICE_OVERRIDE',
    'COST_VIEW', 'SHIFT_OPEN', 'SHIFT_CLOSE', 'SHIFT_MANAGE', 'CASH_EVENT', 'HELD_TICKET_RELEASE', 'DINING_SESSION_VIEW',
    'DINING_SESSION_MANAGE', 'RESERVATION_VIEW', 'RESERVATION_MANAGE', 'KITCHEN_OPERATE', 'CUSTOMER_MANAGE', 'CUSTOMER_VIEW',
    'CUSTOMER_CREDIT_MANAGE', 'DISCOUNT_MANAGE', 'LOYALTY_MANAGE', 'PRODUCT_MANAGE', 'CATEGORY_MANAGE', 'MODIFIER_MANAGE',
    'TABLE_MANAGE', 'INVENTORY_MANAGE', 'INVENTORY_ADJUST', 'TRANSFER_MANAGE', 'PURCHASE_MANAGE', 'SUPPLIER_MANAGE',
    'EXPENSE_MANAGE', 'EXPENSE_VIEW', 'REPORTS_VIEW', 'ORDER_AUDIT_VIEW', 'EMPLOYEE_VIEW', 'EMPLOYEE_MANAGE', 'PAYROLL_VIEW',
];

const List<String> kCashierPermissions = <String>[
    'POS_SALE', 'PAYMENT_PROCESS', 'DISCOUNT_APPLY', 'SHIFT_OPEN', 'SHIFT_CLOSE', 'CASH_EVENT', 'DINING_SESSION_VIEW',
    'DINING_SESSION_MANAGE', 'RESERVATION_VIEW', 'RESERVATION_MANAGE', 'KITCHEN_OPERATE', 'CUSTOMER_MANAGE', 'CUSTOMER_VIEW',
];

const List<String> kAccountantPermissions = <String>[
    'COST_VIEW', 'CUSTOMER_VIEW', 'CUSTOMER_CREDIT_MANAGE', 'EXPENSE_MANAGE', 'EXPENSE_VIEW', 'REPORTS_VIEW', 'EMPLOYEE_VIEW',
    'PAYROLL_VIEW', 'PAYROLL_MANAGE',
];

const List<String> kSystemAdminPermissions = <String>['USERS_MANAGE', 'ROLE_MANAGE', 'STORE_MANAGE', 'SETTINGS_MANAGE'];

const Map<String, List<String>> kRolePermissions = <String, List<String>>{
  'OWNER': kOwnerPermissions,
  'MANAGER': kManagerPermissions,
  'CASHIER': kCashierPermissions,
  'ACCOUNTANT': kAccountantPermissions,
  'SYSTEM_ADMIN': kSystemAdminPermissions,
};

/// The permissions of the first known role in [roles] (empty for an unknown one).
List<String> permissionsForRoles(List<String> roles) {
  for (final String r in roles) {
    final List<String>? p = kRolePermissions[r];
    if (p != null) return p;
  }
  return const <String>[];
}
