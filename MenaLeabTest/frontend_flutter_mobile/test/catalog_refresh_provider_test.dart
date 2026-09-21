import 'dart:async';

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:frontend_flutter_mobile/core/providers/auth_provider.dart';
import 'package:frontend_flutter_mobile/features/pos/models/product_models.dart';
import 'package:frontend_flutter_mobile/features/pos/models/qr_order_event.dart';
import 'package:frontend_flutter_mobile/features/pos/providers/catalog_refresh_provider.dart';
import 'package:frontend_flutter_mobile/features/pos/providers/product_provider.dart';
import 'package:frontend_flutter_mobile/features/pos/providers/qr_order_events_provider.dart';
import 'package:frontend_flutter_mobile/features/pos/services/product_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/qr_order_events_client.dart';

class _CountingProductService extends ProductService {
  int fetches = 0;

  @override
  Future<List<Product>> getProducts({
    String? query,
    int? categoryId,
    int page = 0,
    int size = 100,
  }) async {
    fetches++;
    return const [];
  }

  @override
  Future<List<Category>> getCategories() async => const [];
}

class _FakeSocket extends QrOrderEventsClient {
  final _states = StreamController<QrOrderEventsConnectionState>.broadcast();

  @override
  Stream<QrOrderEventsConnectionState> get connectionStates => _states.stream;

  @override
  Future<void> connect({
    required String serverBaseUrl,
    required String authToken,
  }) async {}

  @override
  Future<void> disconnect() async {}

  @override
  Future<void> dispose() async => _states.close();

  void emit(QrOrderEventsConnectionState s) => _states.add(s);
}

QrOrderEvent _event(String wireType) => QrOrderEvent.fromJson({
  'type': wireType,
  'saleId': 1,
  'saleNumber': 'TKT-1',
  'tableId': 1,
  'tableNumber': 'T1',
});

Future<void> _settle() => Future<void>.delayed(Duration.zero);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    SharedPreferences.setMockInitialValues({});
    // QrOrderEventsNotifier owns an AudioPlayer — see qr_order_events_
    // reconnect_test.dart for why these are stubbed and never removed.
    final messenger =
        TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
    for (final name in const [
      'xyz.luan/audioplayers.global',
      'xyz.luan/audioplayers',
    ]) {
      messenger.setMockMethodCallHandler(MethodChannel(name), (call) async => null);
    }
  });

  group('live events', () {
    late _CountingProductService products;
    late StreamController<QrOrderEvent> events;
    late ProviderContainer container;
    late CatalogRefreshNotifier notifier;

    setUp(() {
      products = _CountingProductService();
      events = StreamController<QrOrderEvent>.broadcast();
      final provider =
          StateNotifierProvider<CatalogRefreshNotifier, int>((ref) {
            return CatalogRefreshNotifier(ref, eventsOverride: events.stream);
          });
      container = ProviderContainer(
        overrides: [productServiceProvider.overrideWithValue(products)],
      );
      notifier = container.read(provider.notifier);
      // Instantiate the grid's notifier, then forget its own initial fetch.
      container.read(productsProvider);
    });

    tearDown(() {
      container.dispose();
      events.close();
    });

    test('a CATALOG_UPDATED event silently re-fetches the product grid',
        () async {
      final before = products.fetches;

      events.add(_event('CATALOG_UPDATED'));
      await _settle();
      await _settle();

      expect(products.fetches, before + 1);
      expect(notifier.state, 1, reason: 'refresh counter bumped');
    });

    test('every further CATALOG_UPDATED refreshes again', () async {
      final before = products.fetches;

      events.add(_event('CATALOG_UPDATED'));
      events.add(_event('CATALOG_UPDATED'));
      await _settle();
      await _settle();

      expect(products.fetches, before + 2);
      expect(notifier.state, 2);
    });

    test('order events do NOT refresh the catalog', () async {
      final before = products.fetches;

      events.add(_event('NEW_QR_ORDER'));
      events.add(_event('QR_ORDER_UPDATED'));
      await _settle();
      await _settle();

      expect(products.fetches, before);
      expect(notifier.state, 0);
    });
  });

  group('catch-up on (re)connect', () {
    test('a catalog edit made while this device was offline is picked up '
        'when the socket reconnects', () async {
      final products = _CountingProductService();
      final socket = _FakeSocket();
      final container = ProviderContainer(
        overrides: [
          productServiceProvider.overrideWithValue(products),
          isAuthenticatedProvider.overrideWithValue(true),
          qrOrderEventsProvider.overrideWith(
            (ref) => QrOrderEventsNotifier(ref, client: socket),
          ),
        ],
      );
      addTearDown(container.dispose);

      final notifier = container.read(catalogRefreshProvider.notifier);
      container.read(productsProvider);
      await _settle();
      final before = products.fetches;

      socket.emit(QrOrderEventsConnectionState.connecting);
      await _settle();
      expect(products.fetches, before, reason: 'connecting is not connected');

      socket.emit(QrOrderEventsConnectionState.connected);
      await _settle();
      await _settle();

      expect(products.fetches, greaterThan(before));
      expect(notifier.state, 1);
    });
  });
}
