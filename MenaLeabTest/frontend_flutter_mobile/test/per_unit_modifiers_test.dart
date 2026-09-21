import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:frontend_flutter_mobile/core/providers/currency_provider.dart';
import 'package:frontend_flutter_mobile/features/pos/models/cart_models.dart';
import 'package:frontend_flutter_mobile/features/pos/models/modifier_models.dart';
import 'package:frontend_flutter_mobile/features/pos/models/product_models.dart';
import 'package:frontend_flutter_mobile/features/pos/providers/cart_provider.dart';
import 'package:frontend_flutter_mobile/features/pos/services/cart_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/waiting_number_service.dart';
import 'package:frontend_flutter_mobile/features/pos/widgets/product_modifier_sheet.dart';

import 'test_l10n_helper.dart';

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

const _sugar50 = SelectedModifier(
  groupId: 1,
  groupName: 'Sugar',
  optionId: 10,
  optionName: '50%',
  priceDelta: 0,
);
const _sugar100 = SelectedModifier(
  groupId: 1,
  groupName: 'Sugar',
  optionId: 11,
  optionName: '100%',
  priceDelta: 0,
);
const _extraShot = SelectedModifier(
  groupId: 2,
  groupName: 'Add-ons',
  optionId: 20,
  optionName: 'Extra Shot',
  priceDelta: 0.75,
);

Product _latte({bool withModifiers = true}) => Product(
  id: 1,
  sku: 'SKU1',
  barcode: 'BAR1',
  nameEn: 'Latte',
  nameKm: 'Latte',
  cost: 1,
  price: 4,
  active: true,
  categoryId: 1,
  modifierGroups: withModifiers
      ? const [
          ModifierGroupResponse(
            id: 1,
            nameEn: 'Sugar',
            nameKm: 'Sugar',
            isRequired: true,
            multiSelect: false,
            active: true,
            displayOrder: 0,
            options: [
              ModifierOptionResponse(
                id: 10,
                nameEn: '50%',
                nameKm: '50%',
                priceDelta: 0,
                active: true,
                displayOrder: 0,
              ),
              ModifierOptionResponse(
                id: 11,
                nameEn: '100%',
                nameKm: '100%',
                priceDelta: 0,
                active: true,
                displayOrder: 1,
              ),
            ],
          ),
          ModifierGroupResponse(
            id: 2,
            nameEn: 'Add-ons',
            nameKm: 'Add-ons',
            isRequired: false,
            multiSelect: true,
            active: true,
            displayOrder: 1,
            options: [
              ModifierOptionResponse(
                id: 20,
                nameEn: 'Extra Shot',
                nameKm: 'Extra Shot',
                priceDelta: 0.75,
                active: true,
                displayOrder: 0,
              ),
            ],
          ),
        ]
      : const [],
);

CartItem _item(
  String id, {
  int qty = 1,
  List<SelectedModifier> mods = const [],
  String? note,
  double? discount,
}) => CartItem(
  id: id,
  product: _latte(),
  qty: qty,
  addedAt: 0,
  selectedModifiers: mods,
  note: note,
  discountAmount: discount,
);

final _refProvider = Provider<Ref>((ref) => ref);

Future<CartNotifier> _notifier(_FakeCartService service) async {
  final container = ProviderContainer();
  addTearDown(container.dispose);
  final notifier = CartNotifier(
    service,
    WaitingNumberService(),
    container.read(_refProvider),
  );
  for (var i = 0; i < 20; i++) {
    if (!notifier.state.loading) break;
    await Future<void>.delayed(const Duration(milliseconds: 10));
  }
  return notifier;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  group('CartItem.selectionKey', () {
    test('identical purchases share a key regardless of the order the '
        'modifiers were picked in', () {
      expect(
        _item('a', mods: [_sugar50, _extraShot]).selectionKey,
        _item('b', mods: [_extraShot, _sugar50]).selectionKey,
      );
    });

    test('a different modifier, note or per-unit discount changes the key — '
        'those are different purchases and must never silently merge', () {
      final base = _item('a', mods: [_sugar50]).selectionKey;
      expect(_item('b', mods: [_sugar100]).selectionKey, isNot(base));
      expect(_item('c', mods: [_sugar50], note: 'less ice').selectionKey,
          isNot(base));
      expect(_item('d', mods: [_sugar50], discount: 1).selectionKey, isNot(base));
      expect(_item('e', mods: const []).selectionKey, isNot(base));
    });

    test('quantity and id are NOT part of the key (they are what merging '
        'sums / replaces)', () {
      expect(
        _item('a', qty: 1, mods: [_sugar50]).selectionKey,
        _item('zzz', qty: 5, mods: [_sugar50]).selectionKey,
      );
    });
  });

  group('CartNotifier.addItem merges identical lines', () {
    test('adding the same product+modifiers twice increments one line',
        () async {
      final cart = await _notifier(_FakeCartService());

      await cart.addItem(_item('a', qty: 1, mods: [_sugar50]));
      await cart.addItem(_item('b', qty: 2, mods: [_sugar50]));

      expect(cart.state.items, hasLength(1));
      expect(cart.state.items.single.qty, 3);
      expect(cart.state.items.single.id, 'a', reason: 'the first line survives');
    });

    test('a different modifier combination starts its own line', () async {
      final cart = await _notifier(_FakeCartService());

      await cart.addItem(_item('a', mods: [_sugar50]));
      await cart.addItem(_item('b', mods: [_sugar100]));

      expect(cart.state.items, hasLength(2));
    });
  });

  group('CartNotifier.addItemsWithPerUnitModifiers', () {
    test('units sharing a selection collapse into one line; differing units '
        'get their own — [50%, 50%, 100%] -> qty 2 + qty 1', () async {
      final cart = await _notifier(_FakeCartService());

      await cart.addItemsWithPerUnitModifiers(
        product: _latte(),
        perUnitModifiers: [
          [_sugar50],
          [_sugar50],
          [_sugar100],
        ],
      );

      expect(cart.state.items, hasLength(2));
      final byKey = {
        for (final i in cart.state.items)
          i.selectedModifiers.single.optionName: i.qty,
      };
      expect(byKey, {'50%': 2, '100%': 1});
    });

    test('every unit the same == one line with that quantity (the "apply to '
        'all" default is unchanged)', () async {
      final cart = await _notifier(_FakeCartService());

      await cart.addItemsWithPerUnitModifiers(
        product: _latte(),
        perUnitModifiers: [
          [_sugar50],
          [_sugar50],
          [_sugar50],
        ],
      );

      expect(cart.state.items.single.qty, 3);
    });

    test('merges into a line already in the cart with a matching selection',
        () async {
      final cart = await _notifier(_FakeCartService());
      await cart.addItem(_item('existing', qty: 2, mods: [_sugar50]));

      await cart.addItemsWithPerUnitModifiers(
        product: _latte(),
        perUnitModifiers: [
          [_sugar50],
          [_sugar100],
        ],
      );

      final lines = {
        for (final i in cart.state.items)
          i.selectedModifiers.single.optionName: i.qty,
      };
      expect(lines, {'50%': 3, '100%': 1});
    });

    test('the shared note is applied to every unit', () async {
      final cart = await _notifier(_FakeCartService());

      await cart.addItemsWithPerUnitModifiers(
        product: _latte(),
        perUnitModifiers: [
          [_sugar50],
          [_sugar100],
        ],
        note: 'for table 4',
      );

      expect(cart.state.items.map((i) => i.note), everyElement('for table 4'));
    });

    test('an empty unit list is a no-op', () async {
      final cart = await _notifier(_FakeCartService());
      await cart.addItemsWithPerUnitModifiers(
        product: _latte(),
        perUnitModifiers: const [],
      );
      expect(cart.state.items, isEmpty);
    });

    test('units are priced individually (each unit its own modifier delta)',
        () async {
      final cart = await _notifier(_FakeCartService());

      await cart.addItemsWithPerUnitModifiers(
        product: _latte(),
        perUnitModifiers: [
          [_sugar50],
          [_sugar50, _extraShot],
        ],
      );

      // 4.00 + (4.00 + 0.75)
      expect(cart.state.total, closeTo(8.75, 1e-9));
    });
  });

  group('ProductModifierSheet — Customize each', () {
    late ProviderContainer container;
    late _FakeCartService service;

    Future<void> openSheet(
      WidgetTester tester, {
      Product? product,
      CartItem? initialItem,
    }) async {
      tester.view.physicalSize = const Size(800, 2400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.reset);

      service = _FakeCartService();
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            cartServiceProvider.overrideWithValue(service),
            currencyCodeProvider.overrideWith((ref) async => 'USD'),
          ],
          child: MaterialApp(
            localizationsDelegates: testLocalizationsDelegates,
            supportedLocales: testSupportedLocales,
            home: Scaffold(
              body: Builder(
                builder: (context) => ElevatedButton(
                  onPressed: () => showModalBottomSheet<CartItem>(
                    context: context,
                    isScrollControlled: true,
                    builder: (_) => ProductModifierSheet(
                      product: product ?? _latte(),
                      initialItem: initialItem,
                    ),
                  ),
                  child: const Text('open'),
                ),
              ),
            ),
          ),
        ),
      );
      container = ProviderScope.containerOf(tester.element(find.text('open')));
      await tester.tap(find.text('open'));
      await tester.pumpAndSettle();
    }

    Future<void> setQty(WidgetTester tester, int qty) async {
      for (var i = 1; i < qty; i++) {
        await tester.tap(find.byIcon(Icons.add_circle_outline));
        await tester.pumpAndSettle();
      }
    }

    testWidgets('the toggle only appears once there is more than one unit',
        (tester) async {
      await openSheet(tester);
      expect(find.text('Customize each'), findsNothing);

      await setQty(tester, 2);
      expect(find.text('Customize each'), findsOneWidget);
      expect(find.text('Apply to all'), findsOneWidget);
    });

    testWidgets('a product with no modifier groups never offers it',
        (tester) async {
      await openSheet(tester, product: _latte(withModifiers: false));
      await setQty(tester, 3);
      expect(find.text('Customize each'), findsNothing);
    });

    testWidgets('choosing Customize each shows one chip per unit and seeds '
        'each with the current shared selection', (tester) async {
      await openSheet(tester);
      await tester.tap(find.text('50%')); // shared selection
      await setQty(tester, 3);
      await tester.tap(find.text('Customize each'));
      await tester.pumpAndSettle();

      expect(find.textContaining('Unit 1'), findsOneWidget);
      expect(find.textContaining('Unit 2'), findsOneWidget);
      expect(find.textContaining('Unit 3'), findsOneWidget);
      // Each unit already carries the shared 50% choice.
      expect(find.text('Unit 1 · 50%'), findsOneWidget);
      expect(find.text('Unit 3 · 50%'), findsOneWidget);
    });

    testWidgets('units can differ: cup 1 = 50%, cup 2 = 100% adds two lines '
        'to the cart with the right modifiers', (tester) async {
      await openSheet(tester);
      await setQty(tester, 2);
      await tester.tap(find.text('Customize each'));
      await tester.pumpAndSettle();

      // Unit 1 is active by default.
      await tester.tap(find.text('50%'));
      await tester.pumpAndSettle();
      await tester.tap(find.textContaining('Unit 2'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('100%'));
      await tester.pumpAndSettle();
      expect(find.text('Unit 1 · 50%'), findsOneWidget);
      expect(find.text('Unit 2 · 100%'), findsOneWidget);

      await tester.tap(find.text('Add 2'));
      await tester.pumpAndSettle();

      final items = container.read(cartProvider).items;
      expect(items, hasLength(2));
      expect(
        {for (final i in items) i.selectedModifiers.single.optionName: i.qty},
        {'50%': 1, '100%': 1},
      );
      // The sheet closed.
      expect(find.text('Unit 1 · 50%'), findsNothing);
    });

    testWidgets('units that end up the same still collapse into one line',
        (tester) async {
      await openSheet(tester);
      await setQty(tester, 3);
      await tester.tap(find.text('Customize each'));
      await tester.pumpAndSettle();

      for (final unit in [1, 2, 3]) {
        await tester.tap(find.textContaining('Unit $unit'));
        await tester.pumpAndSettle();
        await tester.tap(find.text('50%'));
        await tester.pumpAndSettle();
      }
      await tester.tap(find.text('Add 3'));
      await tester.pumpAndSettle();

      final items = container.read(cartProvider).items;
      expect(items, hasLength(1));
      expect(items.single.qty, 3);
    });

    testWidgets('EVERY unit must satisfy a required group — one unit missing '
        'its choice blocks Add and shows the validation error', (tester) async {
      await openSheet(tester);
      await setQty(tester, 2);
      await tester.tap(find.text('Customize each'));
      await tester.pumpAndSettle();

      // Only unit 1 gets its required Sugar choice.
      await tester.tap(find.text('50%'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Add 2'));
      await tester.pumpAndSettle();

      expect(container.read(cartProvider).items, isEmpty);
      expect(find.text('Add 2'), findsOneWidget, reason: 'sheet still open');
    });

    testWidgets('the line total sums each unit\'s OWN price', (tester) async {
      await openSheet(tester);
      await setQty(tester, 2);
      await tester.tap(find.text('Customize each'));
      await tester.pumpAndSettle();

      await tester.tap(find.text('50%'));
      await tester.pumpAndSettle();
      await tester.tap(find.textContaining('Unit 2'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('100%'));
      await tester.tap(find.text('Extra Shot')); // +0.75 on unit 2 only
      await tester.pumpAndSettle();

      // 4.00 + (4.00 + 0.75) = 8.75 — not (4.00 + 0.75) * 2 = 9.50.
      expect(find.textContaining('8.75'), findsWidgets);
      expect(find.textContaining('9.50'), findsNothing);
    });

    testWidgets('dropping back to one unit keeps unit 1\'s choice instead of '
        'losing it (and failing validation)', (tester) async {
      await openSheet(tester);
      await setQty(tester, 2);
      await tester.tap(find.text('Customize each'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('100%')); // unit 1 = 100%
      await tester.pumpAndSettle();

      await tester.tap(find.byIcon(Icons.remove_circle_outline));
      await tester.pumpAndSettle();
      expect(find.text('Customize each'), findsNothing);

      await tester.tap(find.textContaining('Add 1'));
      await tester.pumpAndSettle();

      // Nothing was popped into a cart here (single-unit path returns the
      // item to the caller), but the choice must have survived: the sheet
      // closed instead of showing the validation error.
      expect(find.textContaining('Add 1'), findsNothing);
    });

    testWidgets('"Apply to all" is unchanged: one shared choice, popped back '
        'to the caller as a single line, cart untouched by the sheet', (
      tester,
    ) async {
      CartItem? result;
      tester.view.physicalSize = const Size(800, 2400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.reset);
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            cartServiceProvider.overrideWithValue(_FakeCartService()),
            currencyCodeProvider.overrideWith((ref) async => 'USD'),
          ],
          child: MaterialApp(
            localizationsDelegates: testLocalizationsDelegates,
            supportedLocales: testSupportedLocales,
            home: Scaffold(
              body: Builder(
                builder: (context) => ElevatedButton(
                  onPressed: () async {
                    result = await showModalBottomSheet<CartItem>(
                      context: context,
                      isScrollControlled: true,
                      builder: (_) => ProductModifierSheet(product: _latte()),
                    );
                  },
                  child: const Text('open'),
                ),
              ),
            ),
          ),
        ),
      );
      final c = ProviderScope.containerOf(tester.element(find.text('open')));
      await tester.tap(find.text('open'));
      await tester.pumpAndSettle();
      await setQty(tester, 3);
      await tester.tap(find.text('50%'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Add 3'));
      await tester.pumpAndSettle();

      expect(result?.qty, 3);
      expect(result?.selectedModifiers.single.optionName, '50%');
      expect(c.read(cartProvider).items, isEmpty);
    });

    testWidgets('editing a line: Customize each REPLACES the original line '
        'with the per-unit lines (no stale duplicate left behind)', (
      tester,
    ) async {
      final existing = _item('orig', qty: 2, mods: [_sugar50]);
      await openSheet(tester, initialItem: existing);
      // Put the original line in the cart the way the register would.
      await container.read(cartProvider.notifier).addItem(existing);
      expect(container.read(cartProvider).items, hasLength(1));

      await tester.tap(find.text('Customize each'));
      await tester.pumpAndSettle();
      await tester.tap(find.textContaining('Unit 2'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('100%'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Update'));
      await tester.pumpAndSettle();

      final items = container.read(cartProvider).items;
      expect(items.any((i) => i.id == 'orig'), isFalse);
      expect(
        {for (final i in items) i.selectedModifiers.single.optionName: i.qty},
        {'50%': 1, '100%': 1},
      );
    });
  });
}
