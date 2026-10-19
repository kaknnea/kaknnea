import '../../../core/utils/permissions.dart';

/// How the role screen groups permissions: what the till uses (SALE), what runs the business (MANAGEMENT), or both.
/// This follows the design table in `release-prep/ROLES_PERMISSIONS_DESIGN.md` (section 2). A permission not listed is
/// MANAGEMENT: the safe default (it is shown among the business-side rights).
enum PermissionGroup { sale, management, both }

class PermissionGroups {
  const PermissionGroups._();

  static const Set<String> _sale = {
    'POS_SALE',
    'PAYMENT_PROCESS',
    'VOID_SALE',
    'POS_REFUND',
    'DINING_SESSION_VIEW',
    'DINING_SESSION_MANAGE',
    'RESERVATION_VIEW',
    'RESERVATION_MANAGE',
    'DISCOUNT_APPLY',
    'DISCOUNT_OVER_LIMIT',
    'PRICE_OVERRIDE',
    'SHIFT_OPEN',
    'SHIFT_CLOSE',
    'CASH_EVENT',
    'KITCHEN_OPERATE',
  };

  static const Set<String> _both = {
    'HELD_TICKET_RELEASE',
    'CUSTOMER_MANAGE',
    'CUSTOMER_VIEW',
    'SHIFT_MANAGE',
    'CUSTOMER_CREDIT_MANAGE',
  };

  static PermissionGroup of(final String permission) {
    final String n = Permissions.normalize(permission);
    if (_sale.contains(n)) return PermissionGroup.sale;
    if (_both.contains(n)) return PermissionGroup.both;
    return PermissionGroup.management;
  }
}
