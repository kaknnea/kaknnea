// The mobile Customers screen's "Sort by" chips (All / Points / Name /
// Credit), under the search box. One pick at a time; it only re-orders (never
// hides a customer), keeps working while searching, and wraps instead of
// overflowing on a narrow phone. Ported from
// `frontend-flutter-pos/test/customer_list_sort_test.dart`.
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:frontend_flutter_mobile/core/config/pos_theme.dart';
import 'package:frontend_flutter_mobile/core/providers/currency_provider.dart';
import 'package:frontend_flutter_mobile/core/widgets/pos_filter_chip.dart';
import 'package:frontend_flutter_mobile/features/customer_management/screens/mobile_customer_management_screen.dart';
import 'package:frontend_flutter_mobile/features/pos/models/customer_models.dart';
import 'package:frontend_flutter_mobile/features/pos/services/customer_service.dart';

import 'test_l10n_helper.dart';

Customer _c(int id, String name, {int points = 0, double credit = 0}) =>
    Customer.fromJson({
      'id': id,
      'nameEn': name,
      'displayName': name,
      'loyaltyPoints': points,
      'creditBalance': credit,
    });

/// Serves [customers] and applies the search text like the backend.
class _FakeCustomerService extends CustomerService {
  _FakeCustomerService(this.customers);

  final List<Customer> customers;

  @override
  Future<List<Customer>> listCustomers({String query = ''}) async {
    final q = query.toLowerCase();
    return customers
        .where((c) => q.isEmpty || c.displayName.toLowerCase().contains(q))
        .toList();
  }

  @override
  Future<Customer?> getCustomer(int id) async =>
      customers.firstWhere((c) => c.id == id);

  @override
  Future<Customer> createCustomer(CreateCustomerRequest request) =>
      throw UnimplementedError();

  @override
  Future<Customer> updateCustomer(int id, CreateCustomerRequest request) =>
      throw UnimplementedError();

  @override
  Future<void> deleteCustomer(int id) => throw UnimplementedError();

  @override
  Future<CreditLedgerResponse> getCreditLedger(int customerId) =>
      throw UnimplementedError();

  @override
  Future<List<CustomerSaleHistoryEntry>> getCustomerHistory(int customerId) =>
      throw UnimplementedError();
}

/// Deliberately not in any sorted order — this is "the current order".
final _five = [
  _c(1, 'Dara', points: 50, credit: 0),
  _c(2, 'Bopha', points: 300, credit: 4000),
  _c(3, 'Chan', points: 300, credit: 0),
  _c(4, 'Anna', points: 10, credit: 9000),
  _c(5, 'Eve', points: 0, credit: 4000),
];
const _names = ['Dara', 'Bopha', 'Chan', 'Anna', 'Eve'];

Future<void> _open(
  WidgetTester tester, {
  Size size = const Size(420, 1000),
}) async {
  tester.view.physicalSize = size;
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.reset);

  await tester.pumpWidget(ProviderScope(
    overrides: [
      customerServiceProvider.overrideWithValue(_FakeCustomerService(_five)),
      currencyCodeProvider.overrideWith((ref) async => 'USD'),
    ],
    child: const MaterialApp(
      localizationsDelegates: testLocalizationsDelegates,
      supportedLocales: testSupportedLocales,
      home: MobileCustomerManagementScreen(),
    ),
  ));
  await tester.pumpAndSettle();
}

Finder _chip(String label) => find.widgetWithText(PosFilterChip, label);

bool _on(WidgetTester tester, String label) =>
    tester.widget<PosFilterChip>(_chip(label)).selected;

Future<void> _pick(WidgetTester tester, String label) async {
  await tester.tap(_chip(label));
  await tester.pumpAndSettle();
}

/// Customer names in the order they are listed on screen, top to bottom.
List<String> _listed(WidgetTester tester) {
  final shown = [
    for (final n in _names)
      if (find.text(n).evaluate().isNotEmpty) n,
  ];
  shown.sort((a, b) => tester
      .getTopLeft(find.text(a))
      .dy
      .compareTo(tester.getTopLeft(find.text(b)).dy));
  return shown;
}

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));
  tearDown(() => PosTheme.applyMainColor(const Color(0xFF009688)));

  testWidgets(
      'opens on "All" — the list exactly as loaded — with a bold "Sort by" '
      'line under the search box', (tester) async {
    await _open(tester);

    expect(_on(tester, 'All'), isTrue);
    for (final label in ['Points', 'Name', 'Credit']) {
      expect(_on(tester, label), isFalse, reason: label);
    }
    expect(_listed(tester), _names);

    expect(tester.widget<Text>(find.text('Sort by')).style?.fontWeight,
        FontWeight.bold);
    expect(tester.getTopLeft(find.text('Sort by')).dy,
        greaterThan(tester.getBottomLeft(find.byType(TextField)).dy));
  });

  testWidgets(
      'Points: most points first. Name: A to Z. Credit: highest balance '
      'first. All: back to the loaded order — one pick at a time',
      (tester) async {
    await _open(tester);

    await _pick(tester, 'Points');
    expect(_listed(tester), ['Bopha', 'Chan', 'Dara', 'Anna', 'Eve']);
    expect(_on(tester, 'Points'), isTrue);
    expect(_on(tester, 'All'), isFalse);

    await _pick(tester, 'Name');
    expect(_listed(tester), ['Anna', 'Bopha', 'Chan', 'Dara', 'Eve']);
    expect(_on(tester, 'Name'), isTrue);
    expect(_on(tester, 'Points'), isFalse); // picking one un-picks the other

    await _pick(tester, 'Credit');
    expect(_listed(tester), ['Anna', 'Bopha', 'Eve', 'Dara', 'Chan']);

    await _pick(tester, 'All');
    expect(_listed(tester), _names);
    expect(_on(tester, 'All'), isTrue);
  });

  testWidgets('sorting never hides a customer', (tester) async {
    await _open(tester);

    for (final label in ['Points', 'Name', 'Credit']) {
      await _pick(tester, label);
      expect(_listed(tester), hasLength(5), reason: label);
    }
  });

  testWidgets('keeps the sort while searching', (tester) async {
    await _open(tester);

    await _pick(tester, 'Credit');
    await tester.enterText(find.byType(TextField), 'a');
    await tester.pump(const Duration(milliseconds: 400)); // search debounce
    await tester.pumpAndSettle();

    // Dara, Bopha, Chan, Anna match "a"; by credit: Anna, Bopha, Dara, Chan.
    expect(_listed(tester), ['Anna', 'Bopha', 'Dara', 'Chan']);
    expect(_on(tester, 'Credit'), isTrue);
  });

  testWidgets('the picked chip is a solid, fully opaque main-color fill',
      (tester) async {
    const orange = Color(0xFFFF9800);
    PosTheme.applyMainColor(orange);
    await _open(tester);

    Color? fillOf(String label) => (tester
            .widget<AnimatedContainer>(find.descendant(
              of: _chip(label),
              matching: find.byType(AnimatedContainer),
            ))
            .decoration! as BoxDecoration)
        .color;

    expect(fillOf('All'), orange);
    expect(fillOf('Points'), isNot(orange));

    await _pick(tester, 'Points');
    expect(fillOf('Points'), orange);
    expect(fillOf('Points')!.a, 1.0);
    expect(fillOf('All'), isNot(orange));
  });

  testWidgets(
      'on a narrow phone the chips wrap onto a second line — every chip '
      'stays on screen, nothing overflows', (tester) async {
    await _open(tester, size: const Size(320, 1000));

    expect(tester.takeException(), isNull);
    for (final label in ['All', 'Points', 'Name', 'Credit']) {
      final box = tester.getRect(_chip(label));
      expect(box.left, greaterThanOrEqualTo(0), reason: label);
      expect(box.right, lessThanOrEqualTo(320), reason: label);
    }

    await _pick(tester, 'Credit');
    expect(_listed(tester), ['Anna', 'Bopha', 'Eve', 'Dara', 'Chan']);
  });
}
