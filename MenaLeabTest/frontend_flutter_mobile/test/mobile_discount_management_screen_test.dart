// Covers MobileDiscountManagementScreen's core CRUD flows: listing, add, edit,
// active toggle, and delete-with-confirm — the OWNER/MANAGER-only named
// discount catalog. See discount_service.dart / discount_models.dart.

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:frontend_flutter_mobile/features/pos/models/discount_models.dart';
import 'package:frontend_flutter_mobile/features/catalog_management/screens/mobile_discount_management_screen.dart';
import 'package:frontend_flutter_mobile/features/pos/services/discount_service.dart';

import 'test_l10n_helper.dart';

class _FakeDiscountService extends DiscountService {
  final List<Discount> discounts;
  final List<int> deleteCalls = [];
  bool failNextWrite = false;

  _FakeDiscountService(this.discounts);

  @override
  Future<List<Discount>> listDiscounts() async => List.of(discounts);

  @override
  Future<Discount> createDiscount(Map<String, dynamic> request) async {
    if (failNextWrite) throw Exception('backend unreachable');
    final created = Discount(
      id: discounts.length + 1,
      nameEn: request['nameEn'] as String,
      nameKm: request['nameKm'] as String?,
      discountType: request['discountType'] as String,
      discountValue: (request['discountValue'] as num).toDouble(),
      active: request['active'] as bool,
    );
    discounts.add(created);
    return created;
  }

  @override
  Future<Discount> updateDiscount(int id, Map<String, dynamic> request) async {
    if (failNextWrite) throw Exception('backend unreachable');
    final updated = Discount(
      id: id,
      nameEn: request['nameEn'] as String,
      nameKm: request['nameKm'] as String?,
      discountType: request['discountType'] as String,
      discountValue: (request['discountValue'] as num).toDouble(),
      active: request['active'] as bool,
    );
    final index = discounts.indexWhere((d) => d.id == id);
    discounts[index] = updated;
    return updated;
  }

  @override
  Future<void> deleteDiscount(int id) async {
    if (failNextWrite) throw Exception('backend unreachable');
    deleteCalls.add(id);
    discounts.removeWhere((d) => d.id == id);
  }
}

Future<void> _pump(WidgetTester tester, _FakeDiscountService service) async {
  await tester.pumpWidget(
    ProviderScope(
      overrides: [discountServiceProvider.overrideWithValue(service)],
      child: const MaterialApp(
        locale: Locale('en'),
        localizationsDelegates: testLocalizationsDelegates,
        supportedLocales: testSupportedLocales,
        home: MobileDiscountManagementScreen(),
      ),
    ),
  );
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('lists every discount with its type/value', (tester) async {
    await _pump(
      tester,
      _FakeDiscountService([
        const Discount(
          id: 1,
          nameEn: '10% off',
          discountType: 'PERCENT',
          discountValue: 10,
        ),
        const Discount(
          id: 2,
          nameEn: '\$5 off',
          discountType: 'FIXED',
          discountValue: 5,
          active: false,
        ),
      ]),
    );

    expect(find.text('10% off'), findsOneWidget);
    expect(find.text('\$5 off'), findsOneWidget);
    expect(find.text('Percentage · 10%'), findsOneWidget);
    expect(find.text('Fixed Amount · 5.00'), findsOneWidget);
  });

  testWidgets('an empty catalog shows the empty state', (tester) async {
    await _pump(tester, _FakeDiscountService([]));

    expect(find.text('No discounts yet'), findsOneWidget);
  });

  testWidgets('adding a discount calls create and refreshes the list', (
    tester,
  ) async {
    final service = _FakeDiscountService([]);
    await _pump(tester, service);

    await tester.tap(find.byIcon(Icons.add).first);
    await tester.pumpAndSettle();

    await tester.enterText(
      find.widgetWithText(TextField, 'Name (English)'),
      'Staff discount',
    );
    await tester.enterText(
      find.widgetWithText(TextField, 'Discount Value'),
      '15',
    );
    await tester.tap(find.text('Save'));
    await tester.pumpAndSettle();

    expect(service.discounts, hasLength(1));
    expect(service.discounts.single.nameEn, 'Staff discount');
    expect(service.discounts.single.discountType, 'FIXED');
    expect(find.text('Staff discount'), findsOneWidget);
  });

  testWidgets('editing a discount pre-fills the form and saves changes', (
    tester,
  ) async {
    final service = _FakeDiscountService([
      const Discount(
        id: 1,
        nameEn: 'Old name',
        discountType: 'FIXED',
        discountValue: 3,
      ),
    ]);
    await _pump(tester, service);

    await tester.tap(find.text('Old name'));
    await tester.pumpAndSettle();

    expect(find.widgetWithText(TextField, 'Name (English)'), findsOneWidget);
    final nameField = tester.widget<TextField>(
      find.widgetWithText(TextField, 'Name (English)'),
    );
    expect(nameField.controller!.text, 'Old name');

    await tester.enterText(
      find.widgetWithText(TextField, 'Name (English)'),
      'New name',
    );
    await tester.tap(find.text('Save'));
    await tester.pumpAndSettle();

    expect(service.discounts.single.nameEn, 'New name');
    expect(find.text('New name'), findsOneWidget);
  });

  testWidgets('Cancel on the delete confirmation deletes nothing', (
    tester,
  ) async {
    final service = _FakeDiscountService([
      const Discount(
        id: 1,
        nameEn: 'Keep me',
        discountType: 'FIXED',
        discountValue: 3,
      ),
    ]);
    await _pump(tester, service);

    await tester.tap(find.byIcon(Icons.delete_outline));
    await tester.pumpAndSettle();
    expect(find.text('Delete Discount?'), findsOneWidget);

    await tester.tap(find.text('Cancel'));
    await tester.pumpAndSettle();

    expect(service.deleteCalls, isEmpty);
    expect(find.text('Keep me'), findsOneWidget);
  });

  testWidgets('confirming delete removes the discount and calls the service', (
    tester,
  ) async {
    final service = _FakeDiscountService([
      const Discount(
        id: 1,
        nameEn: 'Gone soon',
        discountType: 'FIXED',
        discountValue: 3,
      ),
    ]);
    await _pump(tester, service);

    await tester.tap(find.byIcon(Icons.delete_outline));
    await tester.pumpAndSettle();
    await tester.tap(
      find.descendant(
        of: find.byType(AlertDialog),
        matching: find.text('Delete'),
      ),
    );
    await tester.pumpAndSettle();

    expect(service.deleteCalls, [1]);
    expect(find.text('Gone soon'), findsNothing);
    expect(find.text('No discounts yet'), findsOneWidget);
  });

  testWidgets('a failed delete shows an error and leaves the row in place', (
    tester,
  ) async {
    final service = _FakeDiscountService([
      const Discount(
        id: 1,
        nameEn: 'Still here',
        discountType: 'FIXED',
        discountValue: 3,
      ),
    ])..failNextWrite = true;
    await _pump(tester, service);

    await tester.tap(find.byIcon(Icons.delete_outline));
    await tester.pumpAndSettle();
    await tester.tap(
      find.descendant(
        of: find.byType(AlertDialog),
        matching: find.text('Delete'),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.textContaining('Failed to delete discount'), findsOneWidget);
    expect(find.text('Still here'), findsOneWidget);
  });

  testWidgets(
    'the active Switch toggles a discount without opening the dialog',
    (tester) async {
      final service = _FakeDiscountService([
        const Discount(
          id: 1,
          nameEn: 'Toggle me',
          discountType: 'FIXED',
          discountValue: 3,
        ),
      ]);
      await _pump(tester, service);

      await tester.tap(find.byType(Switch));
      await tester.pumpAndSettle();

      expect(service.discounts.single.active, isFalse);
      expect(find.byType(AlertDialog), findsNothing);
    },
  );
}
