// Covers applying a named catalog Discount at checkout on mobile: the "Pick
// from discount list" button in CartTotals' discount dialog (opening
// DiscountPickerScreen), and how the picked discount's name
// (CartState.discountReason) travels — set on pick, cleared by a quick-%
// chip / clearDiscount, and surviving the SharedPreferences round trip.
// Ported from frontend-flutter-pos/test/discount_catalog_checkout_test.dart.

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:frontend_flutter_mobile/core/providers/currency_provider.dart';
import 'package:frontend_flutter_mobile/features/pos/models/cart_models.dart';
import 'package:frontend_flutter_mobile/features/pos/models/discount_models.dart';
import 'package:frontend_flutter_mobile/features/pos/models/product_models.dart';
import 'package:frontend_flutter_mobile/features/pos/providers/cart_provider.dart';
import 'package:frontend_flutter_mobile/features/pos/services/cart_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/discount_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/waiting_number_service.dart';
import 'package:frontend_flutter_mobile/features/pos/widgets/cart_totals.dart';

import 'test_l10n_helper.dart';

class _FakeCartService extends CartService {
  @override
  Future<void> clearCart() async {}
  @override
  Future<List<CartItem>> getCartItems() async => [];
  @override
  Future<void> removeCartItem(String id) async {}
  @override
  Future<void> saveCartItems(List<CartItem> items) async {}
}

class _FakeDiscountService extends DiscountService {
  _FakeDiscountService(this.discounts);
  final List<Discount> discounts;

  @override
  Future<List<Discount>> listDiscounts() async => discounts;
  @override
  Future<Discount> createDiscount(Map<String, dynamic> request) =>
      throw UnimplementedError();
  @override
  Future<Discount> updateDiscount(int id, Map<String, dynamic> request) =>
      throw UnimplementedError();
  @override
  Future<void> deleteDiscount(int id) => throw UnimplementedError();
}

const _staff = Discount(
  id: 1,
  nameEn: 'Staff Discount',
  discountType: 'PERCENT',
  discountValue: 25,
);
const _voucher = Discount(
  id: 2,
  nameEn: r'$3 Voucher',
  discountType: 'FIXED',
  discountValue: 3,
);
const _retired = Discount(
  id: 3,
  nameEn: 'Retired Promo',
  discountType: 'FIXED',
  discountValue: 1,
  active: false,
);

Product _product() => Product(
  id: 1,
  sku: 'SKU1',
  barcode: 'BAR1',
  nameEn: 'Product 1',
  nameKm: 'Product 1',
  cost: 1,
  price: 50,
  active: true,
  categoryId: 1,
);

CartItem _line() => CartItem(id: 'L1', product: _product(), qty: 1, addedAt: 0);

ProviderContainer _container() => ProviderContainer(
  overrides: [
    cartProvider.overrideWith(
      (ref) => CartNotifier(_FakeCartService(), WaitingNumberService(), ref),
    ),
    discountServiceProvider.overrideWithValue(
      _FakeDiscountService([_staff, _voucher, _retired]),
    ),
    currencyCodeProvider.overrideWith((ref) async => 'USD'),
  ],
);

Future<void> _pumpTotals(
  WidgetTester tester,
  ProviderContainer container,
) async {
  await container.read(cartProvider.notifier).restoreItems(items: [_line()]);
  await tester.pumpWidget(
    UncontrolledProviderScope(
      container: container,
      child: MaterialApp(
        localizationsDelegates: testLocalizationsDelegates,
        supportedLocales: testSupportedLocales,
        home: Scaffold(
          body: SingleChildScrollView(
            child: Consumer(
              builder: (context, ref, _) => CartTotals(
                cart: ref.watch(cartProvider),
                notifier: ref.read(cartProvider.notifier),
              ),
            ),
          ),
        ),
      ),
    ),
  );
  await tester.pumpAndSettle();
}

Future<void> _openPicker(WidgetTester tester) async {
  await tester.tap(find.text('Add Discount'));
  await tester.pumpAndSettle();
  await tester.tap(find.text('Pick from discount list'));
  await tester.pumpAndSettle();
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() => SharedPreferences.setMockInitialValues({}));

  group('CartNotifier discountReason', () {
    test('applyDiscount stores the reason; applying without one clears it', () {
      final container = _container();
      addTearDown(container.dispose);
      final notifier = container.read(cartProvider.notifier);

      notifier.applyDiscount(
        25,
        type: DiscountType.percent,
        reason: 'Staff Discount',
      );
      expect(container.read(cartProvider).discountReason, 'Staff Discount');

      notifier.applyDiscount(5);
      expect(container.read(cartProvider).discountReason, isNull);
    });

    test('clearDiscount clears the reason too', () {
      final container = _container();
      addTearDown(container.dispose);
      final notifier = container.read(cartProvider.notifier);

      notifier.applyDiscount(3, reason: r'$3 Voucher');
      notifier.clearDiscount();

      expect(container.read(cartProvider).discount, 0);
      expect(container.read(cartProvider).discountReason, isNull);
    });

    test('the reason survives the SharedPreferences round trip', () {
      final state = CartState(
        items: [_line()],
        discount: 25,
        discountType: DiscountType.percent,
        discountReason: 'Staff Discount',
      );
      expect(
        CartState.fromJson(state.toJson()).discountReason,
        'Staff Discount',
      );
    });
  });

  group('picker in the cart discount dialog', () {
    testWidgets('lists only ACTIVE discounts', (tester) async {
      final container = _container();
      addTearDown(container.dispose);
      await _pumpTotals(tester, container);

      await _openPicker(tester);

      expect(find.text('Select Discount'), findsOneWidget);
      expect(find.text('Staff Discount'), findsOneWidget);
      expect(find.text(r'$3 Voucher'), findsOneWidget);
      expect(find.text('Retired Promo'), findsNothing);
    });

    testWidgets(
      'picking a PERCENT discount fills the dialog; Apply records amount, '
      'type and the discount name',
      (tester) async {
        final container = _container();
        addTearDown(container.dispose);
        await _pumpTotals(tester, container);

        await _openPicker(tester);
        await tester.tap(find.text('Staff Discount'));
        await tester.pumpAndSettle();

        expect(find.text('Discount: Staff Discount'), findsOneWidget);

        await tester.tap(find.text('Apply'));
        await tester.pumpAndSettle();

        final cart = container.read(cartProvider);
        expect(cart.discount, 25);
        expect(cart.discountType, DiscountType.percent);
        expect(cart.discountReason, 'Staff Discount');
      },
    );

    testWidgets('picking a FIXED discount applies it as a fixed amount', (
      tester,
    ) async {
      final container = _container();
      addTearDown(container.dispose);
      await _pumpTotals(tester, container);

      await _openPicker(tester);
      await tester.tap(find.text(r'$3 Voucher'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Apply'));
      await tester.pumpAndSettle();

      final cart = container.read(cartProvider);
      expect(cart.discount, 3);
      expect(cart.discountType, DiscountType.fixed);
      expect(cart.discountReason, r'$3 Voucher');
    });

    testWidgets('backing out of the picker leaves the dialog untouched', (
      tester,
    ) async {
      final container = _container();
      addTearDown(container.dispose);
      await _pumpTotals(tester, container);

      await _openPicker(tester);
      await tester.pageBack();
      await tester.pumpAndSettle();

      expect(find.textContaining('Discount: '), findsNothing);
      await tester.tap(find.text('Apply'));
      await tester.pumpAndSettle();
      expect(container.read(cartProvider).discount, 0);
      expect(container.read(cartProvider).discountReason, isNull);
    });

    testWidgets(
      'tapping a quick-% chip after picking drops the catalog name (the '
      'amount is no longer a catalog discount)',
      (tester) async {
        final container = _container();
        addTearDown(container.dispose);
        await _pumpTotals(tester, container);

        await _openPicker(tester);
        await tester.tap(find.text('Staff Discount'));
        await tester.pumpAndSettle();
        expect(find.text('Discount: Staff Discount'), findsOneWidget);

        await tester.tap(find.widgetWithText(ActionChip, '10%'));
        await tester.pumpAndSettle();
        expect(find.text('Discount: Staff Discount'), findsNothing);

        await tester.tap(find.text('Apply'));
        await tester.pumpAndSettle();

        final cart = container.read(cartProvider);
        expect(cart.discount, 10);
        expect(cart.discountReason, isNull);
      },
    );
  });
}
