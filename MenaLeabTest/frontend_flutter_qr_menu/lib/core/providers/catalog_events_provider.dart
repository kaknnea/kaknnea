import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../config/app_config.dart';
import '../services/catalog_events_client.dart';
import 'catalog_provider.dart';
import 'table_session_provider.dart';

/// Owns this app's connection to the public `/ws/catalog` feed: connects
/// once the table session is resolved (no point connecting before a
/// customer has even scanned a valid QR code), disconnects if the session
/// resets. On every `CATALOG_UPDATED` event, silently refetches the menu:
/// [categoriesProvider] is invalidated, and [MenuProductsNotifier.refresh]
/// re-fetches the pages already loaded in one quiet request so the
/// customer keeps their scroll position — neither would refresh on its own
/// ("loaded once per app session").
///
/// Unlike `frontend-flutter-pos`'s/`frontend_flutter_waiter_order`'s split
/// "connection owner" + "secondary listener" providers, this app only has
/// one reason to connect at all, so connect/listen/invalidate all live in
/// one notifier rather than two.
class CatalogEventsNotifier extends StateNotifier<CatalogEventsConnectionState> {
  CatalogEventsNotifier(this._ref)
      : super(CatalogEventsConnectionState.disconnected) {
    _stateSubscription = _client.connectionStates.listen((next) {
      state = next;
      // Catch-up: the live feed has no queue/replay of its own, so a
      // modifier/product edit made while this tab was disconnected would
      // otherwise never trigger a refresh — covers both the initial
      // connect and any later reconnect after a dropped connection.
      if (next == CatalogEventsConnectionState.connected) {
        _refreshCatalog();
      }
    });
    _eventsSubscription = _client.events.listen((_) => _refreshCatalog());
  }

  final Ref _ref;
  final CatalogEventsClient _client = CatalogEventsClient();

  StreamSubscription<CatalogEventsConnectionState>? _stateSubscription;
  StreamSubscription<void>? _eventsSubscription;

  void _refreshCatalog() {
    _ref.invalidate(categoriesProvider);
    // refresh() handles its own errors into state — nothing to catch here.
    unawaited(_ref.read(menuProductsProvider.notifier).refresh());
  }

  Future<void> connect() async {
    try {
      await _client.connect(serverBaseUrl: AppConfig.apiBaseUrl);
    } catch (e) {
      debugPrint('Catalog events connect failed: $e');
    }
  }

  Future<void> disconnect() => _client.disconnect();

  @override
  void dispose() {
    unawaited(_stateSubscription?.cancel());
    unawaited(_eventsSubscription?.cancel());
    unawaited(_client.dispose());
    super.dispose();
  }
}

final catalogEventsProvider = StateNotifierProvider<CatalogEventsNotifier,
    CatalogEventsConnectionState>((ref) {
  final notifier = CatalogEventsNotifier(ref);
  // Connect once the table session resolves, disconnect if it resets
  // (e.g. an invalid/rescanned token) — mirrors the staff apps'
  // connect-on-login/disconnect-on-logout wiring, just keyed off table
  // session status instead of auth status (this app has no login).
  ref.listen<TableSessionState>(tableSessionProvider, (previous, next) {
    if (next.status == TableSessionStatus.ready) {
      notifier.connect();
    } else if (previous?.status == TableSessionStatus.ready) {
      notifier.disconnect();
    }
  }, fireImmediately: true);
  return notifier;
});
