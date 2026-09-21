// The mobile Items screen's chips: All / Active / Inactive, and the sort
// switches (bold "Sort by" + All, Price, Stock, Name). Ported from
// `frontend-flutter-pos/test/item_management_filters_test.dart`: the sort
// opens as "All" (price → stock → name); each switch is an independent
// on/off; "All" turns all three on, or all three off when they already are;
// a sort never hides an item; the chips work together with search.
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:frontend_flutter_mobile/core/config/pos_theme.dart';
import 'package:frontend_flutter_mobile/core/providers/currency_provider.dart';
import 'package:frontend_flutter_mobile/core/widgets/pos_filter_chip.dart';
import 'package:frontend_flutter_mobile/features/catalog_management/screens/mobile_item_management_screen.dart';
import 'package:frontend_flutter_mobile/features/pos/models/product_models.dart';
import 'package:frontend_flutter_mobile/features/pos/services/product_service.dart';

import 'test_l10n_helper.dart';

Product _item(
  int id,
  String name, {
  required double price,
  double? stock, // null → the item doesn't use stock
  bool active = true,
}) =>
    Product(
      id: id,
      sku: 'SKU$id',
      barcode: 'BAR$id',
      nameEn: name,
      nameKm: name,
      cost: 0,
      price: price,
      active: active,
      categoryId: 1,
      trackInventory: stock != null,
      stock: stock ?? 0,
    );

class _FakeProductService extends ProductService {
  _FakeProductService(this._list);

  final List<Product> _list;

  @override
  Future<List<Product>> getProducts({
    String? query,
    int? categoryId,
    int page = 0,
    int size = 100,
  }) async =>
      [..._list];

  @override
  Future<List<Category>> getCategories() async => const [];
}

/// Shuffled on purpose: this is "the current order" (sort off).
final _cake = _item(1, 'Cake', price: 3000, stock: 5);
final _water = _item(2, 'Water', price: 2000, stock: 3);
final _service = _item(3, 'Service fee', price: 2000); // doesn't use stock
final _coffee = _item(4, 'Coffee', price: 2000, stock: 8);
final _tea = _item(5, 'Tea', price: 2000, stock: 3);
final _five = [_cake, _water, _service, _coffee, _tea];
const _allNames = ['Cake', 'Water', 'Service fee', 'Coffee', 'Tea'];

Future<void> _open(WidgetTester tester, List<Product> products) async {
  tester.view.physicalSize = const Size(420, 1200);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.reset);

  await tester.pumpWidget(ProviderScope(
    overrides: [
      productServiceProvider.overrideWithValue(_FakeProductService(products)),
      currencyCodeProvider.overrideWith((ref) async => 'USD'),
    ],
    child: const MaterialApp(
      localizationsDelegates: testLocalizationsDelegates,
      supportedLocales: testSupportedLocales,
      home: MobileItemManagementScreen(),
    ),
  ));
  await tester.pumpAndSettle();
}

/// The item names in the order they are listed on screen, top to bottom.
List<String> _listedNames(WidgetTester tester, Iterable<String> names) {
  final shown = [
    for (final n in names)
      if (find.text(n).evaluate().isNotEmpty) n,
  ];
  shown.sort((a, b) => tester
      .getTopLeft(find.text(a))
      .dy
      .compareTo(tester.getTopLeft(find.text(b)).dy));
  return shown;
}

// There are two "All" chips: the status row (first) and the sort row (last).
Finder _statusChip(String label) =>
    find.widgetWithText(PosFilterChip, label).first;
Finder _sortAllChip() => find.widgetWithText(PosFilterChip, 'All').last;
Finder _sortChip(String label) => find.widgetWithText(PosFilterChip, label);

bool _on(WidgetTester tester, Finder chip) =>
    tester.widget<PosFilterChip>(chip).selected;

Future<void> _tap(WidgetTester tester, Finder chip) async {
  await tester.tap(chip);
  await tester.pumpAndSettle();
}

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));
  tearDown(() => PosTheme.applyMainColor(const Color(0xFF009688)));

  testWidgets(
      'opens with All (price → stock → name) on: cheapest first, then by '
      'stock, then by name', (tester) async {
    await _open(tester, _five);

    expect(_on(tester, _sortAllChip()), isTrue);
    expect(_on(tester, _sortChip('Price')), isTrue);
    expect(_on(tester, _sortChip('Stock')), isTrue);
    expect(_on(tester, _sortChip('Name')), isTrue);
    expect(_on(tester, _statusChip('All')), isTrue);

    expect(_listedNames(tester, _allNames),
        ['Tea', 'Water', 'Coffee', 'Service fee', 'Cake']);
  });

  testWidgets('"Sort by" is bold and sits on its own line under the status chips',
      (tester) async {
    await _open(tester, _five);

    expect(tester.widget<Text>(find.text('Sort by')).style?.fontWeight,
        FontWeight.bold);
    expect(tester.getTopLeft(find.text('Sort by')).dy,
        greaterThan(tester.getBottomLeft(_statusChip('Active')).dy));
  });

  testWidgets(
      'each switch is independent: Price off leaves stock → name (011), '
      'Stock off too leaves name only (001), Price back on is price → name',
      (tester) async {
    await _open(tester, _five);

    await _tap(tester, _sortChip('Price')); // 011
    expect(_on(tester, _sortAllChip()), isFalse);
    expect(_listedNames(tester, _allNames),
        ['Tea', 'Water', 'Cake', 'Coffee', 'Service fee']);

    await _tap(tester, _sortChip('Stock')); // 001
    expect(_listedNames(tester, _allNames),
        ['Cake', 'Coffee', 'Service fee', 'Tea', 'Water']);

    await _tap(tester, _sortChip('Price')); // 101
    expect(_listedNames(tester, _allNames),
        ['Coffee', 'Service fee', 'Tea', 'Water', 'Cake']);
  });

  testWidgets(
      'the All chip turns all three on, and off again when they already are '
      '— off means the list is in its current order', (tester) async {
    await _open(tester, _five);

    await _tap(tester, _sortAllChip()); // everything off
    expect(_on(tester, _sortChip('Price')), isFalse);
    expect(_on(tester, _sortChip('Stock')), isFalse);
    expect(_on(tester, _sortChip('Name')), isFalse);
    expect(_listedNames(tester, _allNames),
        ['Cake', 'Water', 'Service fee', 'Coffee', 'Tea']);

    await _tap(tester, _sortChip('Name'));
    await _tap(tester, _sortAllChip()); // one on → All → all three on
    expect(_on(tester, _sortAllChip()), isTrue);
    expect(_listedNames(tester, _allNames),
        ['Tea', 'Water', 'Coffee', 'Service fee', 'Cake']);
  });

  testWidgets('sorting never hides an item', (tester) async {
    await _open(tester, _five);

    for (final chip in ['Price', 'Stock', 'Name']) {
      await _tap(tester, _sortChip(chip));
      expect(_listedNames(tester, _allNames), hasLength(5));
    }
  });

  testWidgets(
      'Active / Inactive chips list only those items, All brings them back, '
      'and the sort still applies inside the group', (tester) async {
    await _open(tester, [
      _item(1, 'Cheap on', price: 1000, stock: 1),
      _item(2, 'Dear on', price: 5000, stock: 1),
      _item(3, 'Old B', price: 3000, stock: 1, active: false),
      _item(4, 'Old A', price: 2000, stock: 1, active: false),
    ]);
    const names = ['Cheap on', 'Dear on', 'Old B', 'Old A'];

    await _tap(tester, _statusChip('Inactive'));
    expect(_listedNames(tester, names), ['Old A', 'Old B']); // by price
    expect(_on(tester, _statusChip('Inactive')), isTrue);
    expect(_on(tester, _statusChip('All')), isFalse);

    await _tap(tester, _statusChip('Active'));
    expect(_listedNames(tester, names), ['Cheap on', 'Dear on']);

    await _tap(tester, _statusChip('All'));
    expect(_listedNames(tester, names),
        ['Cheap on', 'Old A', 'Old B', 'Dear on']);
  });

  testWidgets('a status with no items says so', (tester) async {
    await _open(tester, [_item(1, 'Only active', price: 1, stock: 1)]);

    await _tap(tester, _statusChip('Inactive'));

    expect(find.text('Only active'), findsNothing);
    expect(find.text('No items found'), findsOneWidget);
  });

  testWidgets('works together with the search box', (tester) async {
    await _open(tester, [
      _item(1, 'Green tea', price: 500, stock: 4),
      _item(2, 'Green cake', price: 900, stock: 4, active: false),
      _item(3, 'Black tea', price: 300, stock: 4),
    ]);
    const names = ['Green tea', 'Green cake', 'Black tea'];

    await tester.enterText(find.byType(TextField), 'green');
    await tester.pumpAndSettle();
    expect(_listedNames(tester, names), ['Green tea', 'Green cake']);

    await _tap(tester, _statusChip('Active'));
    expect(_listedNames(tester, names), ['Green tea']);

    await tester.enterText(find.byType(TextField), '');
    await tester.pumpAndSettle();
    expect(_listedNames(tester, names), ['Black tea', 'Green tea']);
  });

  testWidgets('an on chip is a solid, fully opaque main-color fill',
      (tester) async {
    const orange = Color(0xFFFF9800);
    PosTheme.applyMainColor(orange);
    await _open(tester, _five);

    Color? fillOf(Finder chip) => (tester
            .widget<AnimatedContainer>(find.descendant(
              of: chip,
              matching: find.byType(AnimatedContainer),
            ))
            .decoration! as BoxDecoration)
        .color;

    expect(fillOf(_sortChip('Price')), orange);
    expect(fillOf(_sortChip('Price'))!.a, 1.0);

    await _tap(tester, _sortChip('Price'));
    expect(fillOf(_sortChip('Price')), isNot(orange));
  });

  testWidgets(
      'on a narrow phone the chip rows wrap onto a second line — every chip '
      'stays on screen, nothing overflows', (tester) async {
    tester.view.physicalSize = const Size(320, 800);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(ProviderScope(
      overrides: [
        productServiceProvider.overrideWithValue(_FakeProductService(_five)),
        currencyCodeProvider.overrideWith((ref) async => 'USD'),
      ],
      child: const MaterialApp(
        localizationsDelegates: testLocalizationsDelegates,
        supportedLocales: testSupportedLocales,
        home: MobileItemManagementScreen(),
      ),
    ));
    await tester.pumpAndSettle();

    expect(tester.takeException(), isNull);
    for (final chip in ['Price', 'Stock', 'Name']) {
      final box = tester.getRect(_sortChip(chip));
      expect(box.left, greaterThanOrEqualTo(0));
      expect(box.right, lessThanOrEqualTo(320)); // fully on screen
    }
    // The bold label and its chips no longer fit one line at 320px, so the
    // last chip is on a lower line than the label.
    expect(tester.getCenter(_sortChip('Name')).dy,
        greaterThan(tester.getCenter(find.text('Sort by')).dy));

    // ...and it still works.
    await _tap(tester, _sortChip('Name'));
    expect(_on(tester, _sortChip('Name')), isFalse);
  });
}
