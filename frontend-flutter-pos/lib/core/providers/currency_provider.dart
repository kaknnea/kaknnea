import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../services/api_service.dart';

/// Fetches the store's currency code from the backend settings
/// (e.g., "KHR", "USD") once and caches it for the lifetime of the app.
final currencyCodeProvider = FutureProvider<String>((ref) async {
  final api = ref.read(apiServiceProvider);
  try {
    final data = await api.get<Map<String, dynamic>>('/api/settings/general');
    return (data['currency'] as String?) ?? 'KHR';
  } catch (_) {
    // Fallback — the backend is almost always KHR for this store.
    return 'KHR';
  }
});
