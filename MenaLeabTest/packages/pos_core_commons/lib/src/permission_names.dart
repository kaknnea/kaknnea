/// Matching the permission names the server sent (login, then `GET /api/auth/me`).
///
/// Only names are compared: **no role name is ever consulted**, so a role whose permissions an owner edited behaves exactly as edited. Each
/// app wraps this for its own `User` model (`Permissions.has(user, ...)`); the server stays the authority, this only decides what is offered.
class PermissionNames {
  const PermissionNames._();

  // Shared canonical permission names (without PERM_ prefix).
  static const String diningKitchenView = 'DINING_KITCHEN_VIEW';
  static const String diningKitchenOperate = 'DINING_KITCHEN_OPERATE';
  static const String diningKitchenDeliver = 'DINING_KITCHEN_DELIVER';
  static const String shiftsRegistersView = 'SHIFTS_REGISTERS_VIEW';
  static const String shiftsRegistersManage = 'SHIFTS_REGISTERS_MANAGE';
  static const String shiftsRegistersBindDevice = 'SHIFTS_REGISTERS_BIND_DEVICE';
  static const String deviceTerminate = 'DEVICE_TERMINATE';
  static const String deviceTerminateAll = 'DEVICE_TERMINATE_ALL';
  static const String storeManage = 'STORE_MANAGE';

  /// `PERM_POS_REGISTER_VIEW` and `POS_REGISTER_VIEW` are the same permission (old rows carry the prefix).
  static String normalize(final String permission) => permission.startsWith('PERM_') ? permission.substring(5) : permission;

  /// Does [held] contain [permission] (with or without the prefix, on either side)?
  static bool holds(final Iterable<String>? held, final String permission) {
    if (held == null) return false;
    final String wanted = normalize(permission);
    return held.any((final String p) => normalize(p) == wanted);
  }

  /// True when [held] contains at least one of [permissions].
  static bool holdsAny(final Iterable<String>? held, final Iterable<String> permissions) =>
      permissions.any((final String p) => holds(held, p));
}
