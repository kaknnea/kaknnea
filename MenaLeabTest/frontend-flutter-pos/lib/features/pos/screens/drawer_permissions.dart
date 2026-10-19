import '../../../core/models/auth_models.dart';
import '../../../core/utils/permissions.dart';

/// Which permission(s) open which drawer entry. A user sees an entry when they hold AT LEAST ONE of its permissions; a menu
/// (group) is shown when at least one of its entries is. No role name is used anywhere: a role whose permissions were edited
/// gets exactly the menus those permissions give. The server still checks every request.
class DrawerPermissions {
  const DrawerPermissions._();

  /// route (as in the drawer, without the slash) -> any-of permissions.
  static const Map<String, List<String>> route = <String, List<String>>{
    // 1-2 Register, Held Tickets
    'pos': ['POS_SALE'],
    'open-tickets': ['POS_SALE'],
    // 3 Inventory Management
    'inventory': ['INVENTORY_MANAGE'],
    'purchase-orders': ['PURCHASE_MANAGE'],
    'transfer-orders': ['TRANSFER_MANAGE'],
    'stock-adjustments': ['INVENTORY_ADJUST', 'INVENTORY_MANAGE'],
    'inventory-counts': ['INVENTORY_MANAGE'],
    'productions': ['INVENTORY_MANAGE'],
    'suppliers': ['SUPPLIER_MANAGE'],
    'inventory-history': ['INVENTORY_MANAGE'],
    'inventory-valuation': ['COST_VIEW'],
    'daily-purchases': ['PURCHASE_MANAGE'],
    'inventory-summary': ['INVENTORY_MANAGE'],
    // 4 Receipts
    'receipts': ['POS_SALE'],
    'order-audit-log': ['ORDER_AUDIT_VIEW'],
    // 5 Reports
    'report-sales-summary': ['REPORTS_VIEW'],
    'report-sales-by-item': ['REPORTS_VIEW'],
    'report-sales-by-category': ['REPORTS_VIEW'],
    'report-sales-by-employee': ['REPORTS_VIEW'],
    'report-sales-by-payment-type': ['REPORTS_VIEW'],
    'report-receipts': ['REPORTS_VIEW'],
    'report-sales-by-modifier': ['REPORTS_VIEW'],
    'report-discounts': ['REPORTS_VIEW'],
    'report-taxes': ['REPORTS_VIEW'],
    'report-income': ['REPORTS_VIEW'],
    'report-profit-loss': ['COST_VIEW'],
    'report-cogs': ['COST_VIEW'],
    'report-purchase-cost': ['COST_VIEW'],
    'expenses': ['EXPENSE_VIEW', 'EXPENSE_MANAGE'],
    'other-income': ['EXPENSE_VIEW', 'EXPENSE_MANAGE'],
    // 6 Items
    'items': ['PRODUCT_MANAGE'],
    'add-item': ['PRODUCT_MANAGE'],
    'categories': ['CATEGORY_MANAGE'],
    'modifiers': ['MODIFIER_MANAGE'],
    'units': ['PRODUCT_MANAGE'],
    'discounts': ['DISCOUNT_MANAGE'],
    // 7 Employees
    'employeelist': ['EMPLOYEE_VIEW', 'EMPLOYEE_MANAGE'],
    'useraccount': ['USERS_MANAGE'],
    'accessRole': ['ROLE_MANAGE'],
    'permission': ['ROLE_MANAGE'],
    // 8 Customers
    'customers': ['CUSTOMER_VIEW', 'CUSTOMER_MANAGE'],
    'add-customer': ['CUSTOMER_MANAGE'],
    // 9 Tables
    'tables': ['TABLE_MANAGE'],
    'add-table': ['TABLE_MANAGE'],
    // 10 Reservations
    'reservations': ['RESERVATION_VIEW', 'RESERVATION_MANAGE'],
    // 11 Shifts
    'shifts': ['SHIFT_OPEN', 'SHIFT_CLOSE', 'SHIFT_MANAGE'],
    'shift-history': ['SHIFT_MANAGE'],
    // 12 Settings
    'settings': ['SETTINGS_MANAGE'],
  };

  /// Entries every signed-in user sees: "My account & device" (their own account and password, language and appearance, this
  /// device's printer). Company, store, limits, roles and modules stay behind SETTINGS_MANAGE.
  static const Set<String> everyone = <String>{'my-account'};

  /// May [user] open the drawer entry [routeName]? An entry not listed here is hidden (a new page must be mapped on purpose).
  static bool canOpen(final User? user, final String routeName) {
    if (everyone.contains(routeName)) return user != null;
    final List<String>? needed = route[routeName];
    return needed != null && Permissions.hasAny(user, needed);
  }
}
