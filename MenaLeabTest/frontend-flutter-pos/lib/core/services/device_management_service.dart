import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/managed_device.dart';
import 'api_service.dart';

/// Settings -> Devices: the connected devices, their names, and revoking one.
///
/// `GET /api/devices` carries the store the app is working in (the owner's switcher, else this device's store) through
/// [StoreScopedReads]; "All stores" leaves it off, which only top management is answered with every device. The backend is the authority
/// on who may do what: a branch manager is answered only the devices of their own store, and a refused call is an [ApiException] (403).
class DeviceManagementService {
  DeviceManagementService(this._api);
  final ApiService _api;

  Future<List<ManagedDevice>> list() async {
    final json = await _api.get<List<dynamic>>('/api/devices');
    return json.map((e) => ManagedDevice.fromJson(e as Map<String, dynamic>)).toList();
  }

  /// `PUT /api/devices/{id}/name`.
  Future<ManagedDevice> rename(final int deviceId, final String name) async {
    final json = await _api.put<Map<String, dynamic>>(
      '/api/devices/$deviceId/name',
      data: <String, dynamic>{'name': name},
    );
    return ManagedDevice.fromJson(json);
  }

  /// `POST /api/devices/{id}/terminate` - revokes the device and frees its register (DEVICE_TERMINATE).
  Future<ManagedDevice> terminate(final int deviceId) async {
    final json = await _api.post<Map<String, dynamic>>('/api/devices/$deviceId/terminate');
    return ManagedDevice.fromJson(json);
  }

  /// `POST /api/devices/{id}/reinstate` - lets a terminated device sign in again, bound to no register (top management only).
  Future<ManagedDevice> reinstate(final int deviceId) async {
    final json = await _api.post<Map<String, dynamic>>('/api/devices/$deviceId/reinstate');
    return ManagedDevice.fromJson(json);
  }
}

final Provider<DeviceManagementService> deviceManagementServiceProvider = Provider<DeviceManagementService>(
  (final Ref<DeviceManagementService> ref) => DeviceManagementService(ref.watch(apiServiceProvider)),
);
