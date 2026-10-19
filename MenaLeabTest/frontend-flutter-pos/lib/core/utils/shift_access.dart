import '../models/auth_models.dart';
import 'permissions.dart';

/// Who is offered the shift-approval screen (pending counts, approve / recount).
///
/// Mirrors the backend's `/api/shifts/pending-approval` and decision endpoints (`SHIFT_MANAGE`); the backend still checks every
/// call, and a decision also needs a manager's credentials. Permissions only.
class ShiftAccess {
  const ShiftAccess._();

  static bool canDecideShifts(User? user) => Permissions.has(user, 'SHIFT_MANAGE');

  /// True when the user may approve a shift decision with their own e-mail (they hold `SHIFT_MANAGE`);
  /// anyone else types a manager's.
  static bool isManagerOrOwner(User? user) => Permissions.has(user, 'SHIFT_MANAGE');

  /// Force-close: closing a shift another cashier opened. Offered only to those the backend lets manage any
  /// shift (the same group as [canDecideShifts]); the backend re-checks it and a manager's credentials
  /// are still required.
  static bool canForceClose(User? user) => canDecideShifts(user);

  /// Open a shift on the bound register (`SHIFT_OPEN`) / close one's own shift (`SHIFT_CLOSE`).
  static bool canOpenShift(User? user) => Permissions.has(user, 'SHIFT_OPEN');
  static bool canCloseOwnShift(User? user) => Permissions.has(user, 'SHIFT_CLOSE');

  /// Cash in / cash out / open drawer (`CASH_EVENT`).
  static bool canRecordCashEvents(User? user) => Permissions.has(user, 'CASH_EVENT');

  /// True when the shift was opened by someone other than [user]. Unknown opener = treated as their own
  /// (the plain Close Shift; the backend decides).
  static bool isOthersShift(User? user, int? openedById) =>
      user != null && openedById != null && openedById != user.id;
}
