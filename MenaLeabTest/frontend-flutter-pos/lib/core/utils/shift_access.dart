import '../models/auth_models.dart';

/// Who is offered the shift-approval screen (pending counts, approve / recount).
///
/// Mirrors the backend's `/api/shifts/pending-approval` and decision endpoints
/// (OWNER, MANAGER, ADMIN, or `PERM_SHIFT_MANAGE`); the backend still checks
/// every call, and a decision also needs a MANAGER/OWNER's credentials.
class ShiftAccess {
  const ShiftAccess._();

  static bool canDecideShifts(User? user) {
    if (user == null) return false;
    if (user.roles.any(const {'OWNER', 'MANAGER', 'ADMIN'}.contains)) return true;
    final perms = user.permissions ?? const <String>[];
    return perms.contains('SHIFT_MANAGE') || perms.contains('PERM_SHIFT_MANAGE');
  }

  /// A MANAGER / OWNER may confirm with their own e-mail; anyone else types a manager's.
  static bool isManagerOrOwner(User? user) =>
      user != null && user.roles.any(const {'OWNER', 'MANAGER'}.contains);

  /// Force-close: closing a shift another cashier opened. Offered only to those the backend lets manage any
  /// shift (the same group as [canDecideShifts]); the backend re-checks it and a MANAGER / OWNER's credentials
  /// are still required.
  static bool canForceClose(User? user) => canDecideShifts(user);

  /// True when the shift was opened by someone other than [user]. Unknown opener = treated as their own
  /// (the plain Close Shift; the backend decides).
  static bool isOthersShift(User? user, int? openedById) =>
      user != null && openedById != null && openedById != user.id;
}
