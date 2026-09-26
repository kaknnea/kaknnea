// A discount added to the cart before "Hold" must survive on the held ticket —
// and keep surviving when the ticket is resumed, re-held or abandoned.
//
// Reported bug (mobile): add a discount, tap Hold, and the held ticket had no
// discount. Cause: HeldTicketService#upsert on the backend saves an ABSENT
// `invoiceDiscount` as 0 (an absent customer likewise clears it), and mobile's
// hold / resume / abandon-resume writes never sent one. frontend-flutter-pos
// always did. This file runs the full cycle against a fake that behaves like
// that backend rule, so a write that forgets the discount fails here.
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:frontend_flutter_mobile/core/services/api_service.dart';
import 'package:frontend_flutter_mobile/features/pos/models/cart_models.dart';
import 'package:frontend_flutter_mobile/features/pos/models/product_models.dart';
import 'package:frontend_flutter_mobile/features/pos/providers/cart_provider.dart';
import 'package:frontend_flutter_mobile/features/pos/providers/held_ticket_provider.dart';
import 'package:frontend_flutter_mobile/features/pos/services/cart_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/held_ticket_service.dart';
import 'package:frontend_flutter_mobile/features/pos/utils/held_order_totals.dart';

class _FakeCartService extends CartService {
  List<CartItem> saved = [];

  @override
  Future<List<CartItem>> getCartItems() async => saved;
  @override
  Future<void> saveCartItems(List<CartItem> items) async => saved = items;
  @override
  Future<void> clearCart() async => saved = [];
  @override
  Future<void> removeCartItem(String id) async {}
}

/// Stands in for `POST /api/pos/open-tickets` with the backend's own rules:
/// a write REPLACES the ticket, and whatever the write leaves out is reset —
/// `invoiceDiscount` to 0 (HeldTicketService.java: `request.getInvoiceDiscount()
/// == null ? ZERO : ...`), the customer to none.
class _BackendLikeHeldTicketService extends HeldTicketService {
  _BackendLikeHeldTicketService() : super(ApiService(), _FakeCartService());

  final Map<String, Map<String, dynamic>> store = {};

  /// Every write received, in order.
  final List<Map<String, dynamic>> writes = [];
  int _nextId = 1;

  @override
  Future<List<Map<String, dynamic>>> fetchHeldTickets() async =>
      store.values.toList();

  @override
  Future<Map<String, dynamic>?> holdTicket({
    required Map<String, dynamic> ticketData,
  }) async {
    writes.add(Map<String, dynamic>.from(ticketData));
    final id = ticketData['id']?.toString() ?? (_nextId++).toString();
    store[id] = {
      'id': id,
      'status': ticketData['status'],
      'cart': ticketData['cart'],
      if (ticketData['tableName'] != null) 'tableName': ticketData['tableName'],
      'invoiceDiscount': ticketData['invoiceDiscount'] ?? 0,
      'discountReason': ticketData['discountReason'],
      'customerId': ticketData['customerId'],
    };
    return store[id];
  }

  @override
  Future<bool> releaseTicket({required String ticketId}) async {
    store.remove(ticketId);
    return true;
  }

  @override
  Future<Map<String, dynamic>?> releaseInProgressTicket({
    required String ticketId,
    String? reason,
  }) async => null;
}

Product _product() => Product(
  id: 1,
  sku: 'SKU1',
  barcode: 'BAR1',
  nameEn: 'Product 1',
  nameKm: 'Product 1',
  cost: 1,
  price: 5,
  active: true,
  categoryId: 1,
);

class _Env {
  _Env(this.container, this.service);
  final ProviderContainer container;
  final _BackendLikeHeldTicketService service;

  CartNotifier get cart => container.read(cartProvider.notifier);
  HeldTicketNotifier get held => container.read(heldTicketProvider.notifier);
  HeldOrder get onlyTicket {
    final tickets = container.read(heldTicketProvider).tickets;
    expect(tickets, hasLength(1));
    return tickets.single;
  }
}

/// A cart holding one 5.00 product, ready to be discounted and held.
Future<_Env> _env() async {
  final service = _BackendLikeHeldTicketService();
  final container = ProviderContainer(
    overrides: [
      cartServiceProvider.overrideWithValue(_FakeCartService()),
      heldTicketServiceProvider.overrideWithValue(service),
    ],
  );
  addTearDown(container.dispose);
  final env = _Env(container, service);
  for (var i = 0; i < 20; i++) {
    if (!env.cart.state.loading) break;
    await Future<void>.delayed(const Duration(milliseconds: 10));
  }
  await env.cart.addItemFromProduct(_product());
  return env;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUp(() => SharedPreferences.setMockInitialValues({}));

  group('Hold', () {
    test('keeps a fixed discount on the held ticket', () async {
      final env = await _env();
      env.cart.applyDiscount(2);

      await env.held.holdCurrentCart(env.cart.state.items);

      expect(env.service.writes.single['invoiceDiscount'], 2);
      expect(env.onlyTicket.invoiceDiscount, 2);
      // ...and the ticket's card shows the price AFTER the discount: 5.00 - 2.00.
      expect(heldOrderTotal(env.onlyTicket), 3);
    });

    test('keeps a percent discount, as the amount it resolves to', () async {
      final env = await _env();
      env.cart.applyDiscount(10, type: DiscountType.percent); // 10% of 5.00

      await env.held.holdCurrentCart(env.cart.state.items);

      expect(env.service.writes.single['invoiceDiscount'], 0.5);
      expect(env.onlyTicket.invoiceDiscount, 0.5);
    });

    test('keeps the discount\'s label (a named catalog discount)', () async {
      final env = await _env();
      env.cart.applyDiscount(2, reason: 'Staff meal');

      await env.held.holdCurrentCart(env.cart.state.items);

      expect(env.service.writes.single['discountReason'], 'Staff meal');
      expect(env.onlyTicket.discountReason, 'Staff meal');
    });

    test('with no discount, sends an explicit zero', () async {
      final env = await _env();

      await env.held.holdCurrentCart(env.cart.state.items);

      expect(env.service.writes.single['invoiceDiscount'], 0);
      expect(env.service.writes.single.containsKey('discountReason'), isFalse);
      expect(env.onlyTicket.invoiceDiscount, 0);
    });
  });

  group('Resuming a held ticket', () {
    test('puts its discount back in the cart, and does not wipe it on the '
        'backend', () async {
      final env = await _env();
      env.cart.applyDiscount(2, reason: 'Staff meal');
      await env.held.holdCurrentCart(env.cart.state.items);

      await env.held.restoreTicket(env.onlyTicketOrInProgress());

      // The cart shows the discount again, as a fixed amount.
      final cart = env.cart.state;
      expect(cart.discountAmount, 2);
      expect(cart.discountType, DiscountType.fixed);
      expect(cart.discountReason, 'Staff meal');
      // The "checked out" (in_progress) write kept it — without this the
      // backend zeroed the discount the instant the ticket was resumed.
      final resumeWrite = env.service.writes.last;
      expect(resumeWrite['status'], 'in_progress');
      expect(resumeWrite['invoiceDiscount'], 2);
      expect(resumeWrite['discountReason'], 'Staff meal');
      expect(env.service.store.values.single['invoiceDiscount'], 2);
    });

    test('hold → resume → hold again: the discount is still there', () async {
      final env = await _env();
      env.cart.applyDiscount(2);
      await env.held.holdCurrentCart(env.cart.state.items);
      await env.held.restoreTicket(env.onlyTicketOrInProgress());

      await env.held.holdCurrentCart(
        env.cart.state.items,
        ticketId: env.cart.state.heldTicketId,
      );

      expect(env.onlyTicket.invoiceDiscount, 2);
    });

    test('a discount changed after resuming is what gets saved', () async {
      final env = await _env();
      env.cart.applyDiscount(2);
      await env.held.holdCurrentCart(env.cart.state.items);
      await env.held.restoreTicket(env.onlyTicketOrInProgress());

      env.cart.applyDiscount(1);
      await env.held.holdCurrentCart(
        env.cart.state.items,
        ticketId: env.cart.state.heldTicketId,
      );

      expect(env.onlyTicket.invoiceDiscount, 1);
    });

    test('abandoning the resume (Clear) puts the ticket back with its '
        'discount', () async {
      final env = await _env();
      env.cart.applyDiscount(2, reason: 'Staff meal');
      await env.held.holdCurrentCart(env.cart.state.items);
      await env.held.restoreTicket(env.onlyTicketOrInProgress());

      await env.held.cancelResume();

      expect(env.onlyTicket.invoiceDiscount, 2);
      expect(env.onlyTicket.discountReason, 'Staff meal');
      expect(env.cart.state.items, isEmpty);
    });
  });
}

extension on _Env {
  /// The ticket, wherever it currently sits (held list, or checked out as
  /// in_progress) — the notifier splits them, the backend fake stores one.
  HeldOrder onlyTicketOrInProgress() {
    final state = container.read(heldTicketProvider);
    final all = [...state.tickets, ...state.inProgressTickets];
    expect(all, hasLength(1));
    return all.single;
  }
}
