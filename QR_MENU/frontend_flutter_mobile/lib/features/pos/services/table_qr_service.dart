import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/services/api_service.dart';
import '../models/table_qr_models.dart';

/// Talks to the backend's table QR-token endpoints. No local/offline
/// fallback here (unlike `TableService`'s `LocalTableService` split) — a
/// QR code that encodes a fake offline token would just be a broken QR
/// once printed, so there's nothing sensible to fake when
/// `AppConfig.useApiTableService` is off; this always hits the real API.
class TableQrService {
  TableQrService(this._api);

  final ApiService _api;

  /// Lazily creates a QR token for [tableId] if it doesn't have one yet,
  /// otherwise returns the existing one. Safe to call every time the QR
  /// screen opens.
  Future<TableQrToken> getOrCreateQrToken(int tableId) async {
    final response = await _api.post<Map<String, dynamic>>(
      '/api/tables/$tableId/qr-token',
    );
    return TableQrToken.fromJson(response);
  }

  /// Always issues a brand-new token for [tableId], permanently
  /// invalidating any previously printed QR code. Callers must confirm
  /// with the user before calling this — see
  /// `mobile_table_qr_screen.dart`'s regenerate confirmation dialog.
  Future<TableQrToken> regenerateQrToken(int tableId) async {
    final response = await _api.post<Map<String, dynamic>>(
      '/api/tables/$tableId/qr-token/regenerate',
    );
    return TableQrToken.fromJson(response);
  }
}

final tableQrServiceProvider = Provider<TableQrService>((ref) {
  return TableQrService(ref.read(apiServiceProvider));
});
