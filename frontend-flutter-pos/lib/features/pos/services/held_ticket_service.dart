import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../../core/config/app_config.dart';
import '../../../core/services/api_service.dart';
import 'cart_service.dart';

/// Abstract service for held ticket operations in POS.
/// Extend this class to provide concrete implementations.
///
/// Consider returning a Result/Either type for error handling.
abstract class HeldTicketService {
  static const String endpoint = '/api/pos/open-tickets';

  /// API service dependency (may be unused by local impls)
  final ApiService api;

  /// Cart service dependency (unused by default but kept for symmetry)
  final CartService cartService;

  HeldTicketService(final ApiService api, final CartService cartService)
      : api = api,
        cartService = cartService;

  /// Fetch held tickets (raw JSON maps)
  Future<List<Map<String, dynamic>>> fetchHeldTickets();

  /// Hold a ticket
  Future<bool> holdTicket({required final Map<String, dynamic> ticketData});

  /// Release a held ticket
  Future<bool> releaseTicket({required final String ticketId});
}

/// In-memory implementation with SharedPreferences persistence.
/// Used when sync is disabled or in tests.
class LocalHeldTicketService extends HeldTicketService {
  static const String _prefsKey = 'held_tickets_local';

  final Map<String, Map<String, dynamic>> _store = {};
  int _nextId = 1;

  LocalHeldTicketService(super.api, super.cartService) {
    _loadFromPrefs();
  }

  Future<void> _loadFromPrefs() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final jsonStr = prefs.getString(_prefsKey);
      if (jsonStr != null) {
        final List<dynamic> list = json.decode(jsonStr) as List<dynamic>;
        for (final item in list) {
          final map = item as Map<String, dynamic>;
          final id = map['id']?.toString() ?? '${_nextId++}';
          _store[id] = map;
        }
        // update _nextId to be higher than any stored id
        for (final key in _store.keys) {
          final parsed = int.tryParse(key);
          if (parsed != null && parsed >= _nextId) {
            _nextId = parsed + 1;
          }
        }
      }
    } catch (_) {}
  }

  Future<void> _saveToPrefs() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final list = _store.values.toList();
      await prefs.setString(_prefsKey, json.encode(list));
    } catch (_) {}
  }

  @override
  Future<List<Map<String, dynamic>>> fetchHeldTickets() async {
    return _store.values.toList();
  }

  @override
  Future<bool> holdTicket({required Map<String, dynamic> ticketData}) async {
    final providedId = ticketData['id']?.toString();
    if (providedId != null && _store.containsKey(providedId)) {
      final copy = Map<String, dynamic>.from(ticketData);
      copy['id'] = providedId;
      _store[providedId] = copy;
      await _saveToPrefs();
      return true;
    }

    final id = (_nextId++).toString();
    final copy = Map<String, dynamic>.from(ticketData);
    copy['id'] = id;
    _store[id] = copy;
    await _saveToPrefs();
    return true;
  }

  @override
  Future<bool> releaseTicket({required String ticketId}) async {
    _store.remove(ticketId);
    await _saveToPrefs();
    return true;
  }
}

/// Network-backed implementation that calls the backend REST API.
class ApiHeldTicketService extends HeldTicketService {
  ApiHeldTicketService(super.api, super.cartService);

  @override
  Future<List<Map<String, dynamic>>> fetchHeldTickets() async {
    final resp = await api.get<List<dynamic>>(HeldTicketService.endpoint);
    return resp.cast<Map<String, dynamic>>();
  }

  @override
  Future<bool> holdTicket({required Map<String, dynamic> ticketData}) async {
    final resp = await api.post<Map<String, dynamic>>(
      HeldTicketService.endpoint,
      data: ticketData,
    );
    return resp != null;
  }

  @override
  Future<bool> releaseTicket({required String ticketId}) async {
    await api.delete<void>('${HeldTicketService.endpoint}/$ticketId');
    return true;
  }
}

/// Provider for HeldTicketService.
/// Selects the network or local implementation via a config flag.
final Provider<HeldTicketService> heldTicketServiceProvider =
    Provider<HeldTicketService>((final ref) {
  final ApiService api = ref.read(apiServiceProvider);
  final CartService cartService = ref.read(cartServiceProvider);
  if (AppConfig.enableHeldTicketSync) {
    return ApiHeldTicketService(api, cartService);
  }
  return LocalHeldTicketService(api, cartService);
});
