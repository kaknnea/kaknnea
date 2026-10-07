import '../models/auth_models.dart';

/// Who may assign / change / remove this POS device's register.
///
/// Mirrors the backend's rule for `/api/devices/{id}/register`
/// (OWNER, MANAGER, ADMIN, or `PERM_SHIFT_MANAGE`) so a cashier is never shown
/// an action the server would refuse. The backend stays the authority: this
/// only decides what is offered.
class RegisterAccess {
  const RegisterAccess._();

  static const Set<String> _roles = {'OWNER', 'MANAGER', 'ADMIN'};

  static bool canManageDeviceRegister(User? user) {
    if (user == null) return false;
    if (user.roles.any(_roles.contains)) return true;
    final perms = user.permissions ?? const <String>[];
    return perms.contains('SHIFT_MANAGE') || perms.contains('PERM_SHIFT_MANAGE');
  }
}
