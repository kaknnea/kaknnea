import '../models/auth_models.dart';
import 'permissions.dart';

/// Who sees the financial screens. These mirror the backend's own `@PreAuthorize` rules (the backend stays the authority; this
/// only keeps staff from seeing a tile that would answer 403). Permissions only: no role name is consulted.
///
/// Viewing and managing are separate: an accountant may read every financial report without being able to add, edit or delete an
/// expense. Cost figures (profit, COGS, purchase cost, valuation, item cost) need `COST_VIEW`.
class FinancialAccess {
  const FinancialAccess._();

  /// Sales and income reports: `REPORTS_VIEW`.
  static bool canViewFinancialReports(User? user) =>
      Permissions.has(user, 'REPORTS_VIEW');

  /// Anything that shows what an item COST us: profit & loss, COGS, purchase cost, inventory valuation, the cost column.
  static bool canViewCost(User? user) => Permissions.has(user, 'COST_VIEW');

  /// Read the expenses and other-income lists: `EXPENSE_VIEW` or `EXPENSE_MANAGE`.
  static bool canViewExpenses(User? user) =>
      Permissions.hasAny(user, const ['EXPENSE_VIEW', 'EXPENSE_MANAGE']);

  /// Add / edit / delete an expense: `EXPENSE_MANAGE`.
  static bool canManageExpenses(User? user) =>
      Permissions.has(user, 'EXPENSE_MANAGE');

  /// Add / edit / delete other income: `EXPENSE_MANAGE` as well.
  static bool canManageOtherIncome(User? user) =>
      Permissions.has(user, 'EXPENSE_MANAGE');
}
