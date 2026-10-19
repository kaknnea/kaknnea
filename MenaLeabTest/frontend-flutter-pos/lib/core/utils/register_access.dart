import '../models/auth_models.dart';
import 'permissions.dart';

/// Who may assign / change / remove this POS device's register.
///
/// Mirrors the backend's rule for `/api/devices/{id}/register` (`SHIFT_MANAGE`) so a cashier is never shown an action the
/// server would refuse. The backend stays the authority: this only decides what is offered. Permissions only.
class RegisterAccess {
  const RegisterAccess._();

  /// Who may create or edit a STORE (`POST/PUT /api/stores`): `STORE_MANAGE`.
  static bool canManageStores(User? user) => Permissions.has(user, 'STORE_MANAGE');

  static bool canManageDeviceRegister(User? user) =>
      Permissions.has(user, 'SHIFT_MANAGE');
}
