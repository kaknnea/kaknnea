// The mobile app previews tax from the same rules the backend charges by
// (`TaxCalculator.java`) — identical to the POS app's: each item's own effective
// rate, the cart discount AND any redeemed reward taken off BEFORE tax, each
// line's tax rounded to the cent and then summed. The backend decides which
// rate an item has (Global Tax OFF and the item's own Tax OFF both arrive as an
// effective rate of 0), so these cover the arithmetic and the "row appears only
// when tax exists" rule; the switches themselves are tested on the backend.
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:frontend_flutter_mobile/core/utils/tax_calculator.dart';
import 'package:frontend_flutter_mobile/features/pos/models/cart_models.dart';
import 'package:frontend_flutter_mobile/features/pos/models/product_models.dart';
import 'package:frontend_flutter_mobile/features/pos/providers/cart_provider.dart';
import 'package:frontend_flutter_mobile/features/pos/services/cart_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/waiting_number_service.dart';
import 'package:frontend_flutter_mobile/features/pos/utils/held_order_totals.dart';
import 'package:frontend_flutter_mobile/features/pos/widgets/cart_totals.dart';

import 'test_l10n_helper.dart';

Product _product(
  int id, {
  double price = 100,
  double rate = 0,
  bool? taxEnabled,
  double? effectiveTaxRate,
}) => Product(
  id: id,
  sku: 'S$id',
  barcode: 'B$id',
  nameEn: 'P$id',
  nameKm: 'P$id',
  cost: 1,
  price: price,
  taxRate: rate,
  taxEnabled: taxEnabled ?? rate > 0,
  effectiveTaxRate: effectiveTaxRate,
  active: true,
  categoryId: 1,
);

CartItem _line(
  int id, {
  double price = 100,
  int qty = 1,
  double rate = 0,
  double? itemDiscount,
}) => CartItem(
  id: 'L$id',
  product: _product(id, price: price, rate: rate),
  qty: qty,
  addedAt: 0,
  discountAmount: itemDiscount,
);

CartState _cart(
  List<CartItem> items, {
  double discount = 0,
  double loyalty = 0,
}) => CartState(items: items, discount: discount, loyalty: loyalty);

class _FakeCartService extends CartService {
  @override
  Future<List<CartItem>> getCartItems() async => [];
  @override
  Future<void> saveCartItems(List<CartItem> items) async {}
  @override
  Future<void> clearCart() async {}
  @override
  Future<void> removeCartItem(String id) async {}
}

void main() {
  group('TaxCalculator', () {
    int tax(List<TaxLine> lines, {int discount = 0}) =>
        TaxCalculator.compute(lines, discountMinor: discount).taxMinor;

    test('each line uses its own rate — never one rate for the whole order', () {
      final lines = [
        const TaxLine(netMinor: 10000, rate: 0.10),
        const TaxLine(netMinor: 10000, rate: 0),
        const TaxLine(netMinor: 10000, rate: 0.05),
        const TaxLine(netMinor: 10000, rate: 0.15),
      ];
      final result = TaxCalculator.compute(lines);

      expect(result.lines.map((l) => l.taxMinor), [1000, 0, 500, 1500]);
      expect(result.taxMinor, 3000);
    });

    test('100 at 10% less a 20 discount or reward is 80 taxable, 8 tax', () {
      final result = TaxCalculator.compute(const [
        TaxLine(netMinor: 10000, rate: 0.10),
      ], discountMinor: 2000);

      expect(result.lines.single.taxableMinor, 8000);
      expect(result.taxMinor, 800);
    });

    test('a discount is spread over every line, untaxed ones included', () {
      final lines = [
        const TaxLine(netMinor: 10000, rate: 0.10),
        const TaxLine(netMinor: 10000, rate: 0),
        const TaxLine(netMinor: 10000, rate: 0.05),
        const TaxLine(netMinor: 10000, rate: 0.15),
      ];

      expect(tax(lines, discount: 4000), 900 + 0 + 450 + 1350);
    });

    test('each line is rounded half-up to the cent, then summed', () {
      final lines = List.filled(3, const TaxLine(netMinor: 5, rate: 0.10));

      expect(tax(lines), 3);
    });

    test('a discount over the subtotal is clamped: never negative tax', () {
      expect(tax(const [TaxLine(netMinor: 1000, rate: 0.10)], discount: 5000), 0);
    });
  });

  group('CartState tax', () {
    test('mixed rates in one cart: 10% + untaxed + 5% + 15% = 30 tax, 430 total', () {
      final cart = _cart([
        _line(1, rate: 0.10),
        _line(2),
        _line(3, rate: 0.05),
        _line(4, rate: 0.15),
      ]);

      expect(cart.taxAmount, closeTo(30, 1e-9));
      expect(cart.finalTotal, closeTo(430, 1e-9));
    });

    test('a redeemed loyalty reward comes off before tax (100, 10%, reward 20 -> 88)', () {
      final cart = _cart([_line(1, rate: 0.10)], loyalty: 20);

      expect(cart.taxAmount, closeTo(8, 1e-9), reason: 'taxable is 80, not 100');
      expect(cart.finalTotal, closeTo(88, 1e-9));
    });

    test('a cart discount plus a reward are both taken off before tax', () {
      final cart = _cart(
        [_line(1, price: 200, rate: 0.10)],
        discount: 20,
        loyalty: 20,
      );

      expect(cart.taxAmount, closeTo(16, 1e-9));
      expect(cart.finalTotal, closeTo(176, 1e-9));
    });

    test('an item with Tax OFF is untaxed even though a rate is on file', () {
      final off = _product(1, rate: 0.10, taxEnabled: false);
      final cart = _cart([CartItem(id: 'a', product: off, qty: 1, addedAt: 0)]);

      expect(cart.taxAmount, 0);
    });

    test('an effective rate from the backend wins (Global Tax OFF arrives as 0)', () {
      final product = _product(1, rate: 0.10, taxEnabled: true, effectiveTaxRate: 0);
      final cart = _cart([CartItem(id: 'a', product: product, qty: 1, addedAt: 0)]);

      expect(cart.taxAmount, 0);
      expect(cart.finalTotal, 100);
    });
  });

  group('Product tax fields', () {
    test('reads taxEnabled and the backend\'s effectiveTaxRate', () {
      final p = Product.fromJson({
        'id': 1,
        'price': 10,
        'taxRate': 0.10,
        'taxEnabled': true,
        'effectiveTaxRate': 0.0,
      });

      expect(p.taxRate, 0.10);
      expect(p.taxEnabled, isTrue);
      expect(p.effectiveTaxRate, 0);
    });

    test('an older backend that sends only a rate: >0 means taxable', () {
      final taxed = Product.fromJson({'id': 1, 'price': 10, 'taxRate': 0.05});
      final untaxed = Product.fromJson({'id': 2, 'price': 10, 'taxRate': 0});

      expect(taxed.effectiveTaxRate, 0.05);
      expect(untaxed.taxEnabled, isFalse);
      expect(untaxed.effectiveTaxRate, 0);
    });
  });

  group('held ticket totals', () {
    HeldOrder held(
      List<CartItem> items, {
      double? discount,
      double? total,
      double? tax,
      double? subtotal,
    }) => HeldOrder(
      id: 1,
      status: 'open',
      cartItems: items,
      invoiceDiscount: discount,
      serverTotal: total,
      serverTaxAmount: tax,
      serverSubtotal: subtotal,
    );

    test('the bill before payment: subtotal - discount + tax = total', () {
      final totals = heldOrderTotals(
        held([_line(1, rate: 0.10), _line(2, rate: 0.05)], discount: 20),
      );

      // 10 off each line: 90@10% + 90@5% = 9 + 4.5.
      expect(totals.subtotal, 200);
      expect(totals.discount, 20);
      expect(totals.tax, closeTo(13.5, 1e-9));
      expect(totals.total, closeTo(193.5, 1e-9));
    });

    test('a ticket from the backend uses the backend\'s own figures', () {
      final totals = heldOrderTotals(
        held([_line(1)], discount: 20, subtotal: 100, tax: 8, total: 88),
      );

      expect(totals.tax, 8);
      expect(totals.total, 88);
    });
  });

  group('CartTotals rows', () {
    Future<void> pump(WidgetTester tester, CartState cart) async {
      final container = ProviderContainer(
        overrides: [
          cartProvider.overrideWith(
            (ref) => CartNotifier(_FakeCartService(), WaitingNumberService(), ref),
          ),
        ],
      );
      addTearDown(container.dispose);
      await tester.pumpWidget(
        UncontrolledProviderScope(
          container: container,
          child: MaterialApp(
            localizationsDelegates: testLocalizationsDelegates,
            supportedLocales: testSupportedLocales,
            home: Scaffold(
              body: SingleChildScrollView(
                child: CartTotals(
                  cart: cart,
                  notifier: container.read(cartProvider.notifier),
                ),
              ),
            ),
          ),
        ),
      );
      await tester.pump();
    }

    testWidgets('no Tax row, and no "Tax (0%)", when no tax is charged', (tester) async {
      await pump(tester, _cart([_line(1), _line(2)]));

      expect(find.text('Subtotal'), findsOneWidget);
      expect(find.textContaining('Tax'), findsNothing);
    });

    testWidgets('a Tax row appears — plain "Tax", no blended percentage — when tax exists', (tester) async {
      await pump(tester, _cart([_line(1, rate: 0.10), _line(2, rate: 0.05)]));

      expect(find.text('Tax'), findsOneWidget);
      expect(find.textContaining('%)'), findsNothing);
    });

    testWidgets('a redeemed reward is listed, so Subtotal - Reward + Tax = Total', (tester) async {
      await pump(tester, _cart([_line(1, rate: 0.10)], loyalty: 20));

      expect(find.text('Reward'), findsOneWidget);
      expect(find.text('Tax'), findsOneWidget);
    });
  });
}
