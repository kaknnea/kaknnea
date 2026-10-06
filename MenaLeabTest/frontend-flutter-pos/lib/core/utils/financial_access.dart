import '../models/auth_models.dart';

/// Who sees the financial screens. These mirror the backend's own
/// `@PreAuthorize` rules (the backend stays the authority; this only keeps
/// staff from seeing a tile that would answer 403).
///
/// Viewing and managing are separate: an accountant may read every financial
/// report without being able to add, edit or delete an expense.
class FinancialAccess {
  const FinancialAccess._();

  static bool _hasRole(User? user, Set<String> roles) =>
      user != null && user.roles.any(roles.contains);

  static bool _hasPermission(User? user, String permission) =>
      user?.permissions?.contains(permission) ?? false;

  /// Profit & Loss, Income, COGS, Gross Profit, Purchase cost and the
  /// Expenses / Other income lists: `REPORTS_VIEW`, or OWNER / MANAGER.
  static bool canViewFinancialReports(User? user) =>
      _hasPermission(user, 'REPORTS_VIEW') ||
      _hasRole(user, const {'OWNER', 'MANAGER'});

  /// Add / edit / delete an expense: OWNER, ADMIN, MANAGER or `EXPENSE_MANAGE`.
  static bool canManageExpenses(User? user) =>
      _hasPermission(user, 'EXPENSE_MANAGE') ||
      _hasRole(user, const {'OWNER', 'ADMIN', 'MANAGER'});

  /// Add / edit / delete other income: as expenses, and ACCOUNTANT too.
  static bool canManageOtherIncome(User? user) =>
      _hasPermission(user, 'EXPENSE_MANAGE') ||
      _hasRole(user, const {'OWNER', 'ADMIN', 'MANAGER', 'ACCOUNTANT'});
}
