// The mobile Tables screen's status chips (All + Available / Occupied /
// Reserved / Out of order), under the search box. They narrow the list to one
// status, work together with search, and wrap instead of overflowing.
// Ported from `frontend-flutter-pos/test/table_management_status_filter_test.dart`.
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:frontend_flutter_mobile/core/config/pos_theme.dart';
import 'package:frontend_flutter_mobile/core/services/api_service.dart';
import 'package:frontend_flutter_mobile/core/widgets/pos_filter_chip.dart';
import 'package:frontend_flutter_mobile/features/catalog_management/screens/mobile_table_management_screen.dart';
import 'package:frontend_flutter_mobile/features/pos/models/table_models.dart';
import 'package:frontend_flutter_mobile/features/pos/services/table_service.dart';

import 'test_l10n_helper.dart';

RestaurantTable _table(int id, String name, String status) => RestaurantTable(
      id: id,
      tableNumber: 'T$id',
      displayName: name,
      status: status,
      capacity: 4,
      isActive: true,
      createdAt: DateTime(2026, 9, 1),
      updatedAt: DateTime(2026, 9, 1),
    );

/// Serves [tables] as one page and applies the search text like the backend.
class _FakeTableService extends TableService {
  _FakeTableService(this.tables) : super(ApiService());

  final List<RestaurantTable> tables;

  @override
  Future<TablePage> searchTables({
    final String? search,
    final String? status,
    final String? section,
    final bool? isActive,
    final int page = 0,
    final int size = 20,
    final String? sortBy,
  }) async {
    final q = (search ?? '').toLowerCase();
    final matches = tables
        .where((t) => q.isEmpty || t.displayName.toLowerCase().contains(q))
        .toList();
    return TablePage(
      content: matches,
      number: 0,
      size: matches.length,
      totalElements: matches.length,
      totalPages: 1,
    );
  }

  @override
  Future<TableStats> getStats() async => TableStats.sample();

  @override
  Future<RestaurantTable> createTable(TableCreateRequest request) =>
      throw UnimplementedError();

  @override
  Future<RestaurantTable> updateTable(int id, TableUpdateRequest request) =>
      throw UnimplementedError();

  @override
  Future<void> deleteTable(int id) => throw UnimplementedError();
}

final _mixed = [
  _table(1, 'Table A1', 'OCCUPIED'),
  _table(2, 'Bar 1', 'OCCUPIED'),
  _table(3, 'Bar 2', 'AVAILABLE'),
  _table(4, 'Outdoor 1', 'AVAILABLE'),
  _table(5, 'Outdoor 2', 'RESERVED'),
  _table(6, 'Outdoor 3', 'OUT_OF_ORDER'),
];
const _names = [
  'Table A1',
  'Bar 1',
  'Bar 2',
  'Outdoor 1',
  'Outdoor 2',
  'Outdoor 3',
];

Future<void> _open(
  WidgetTester tester,
  List<RestaurantTable> tables, {
  Size size = const Size(420, 1000),
}) async {
  tester.view.physicalSize = size;
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.reset);

  await tester.pumpWidget(ProviderScope(
    overrides: [
      tableServiceProvider.overrideWithValue(_FakeTableService(tables)),
    ],
    child: const MaterialApp(
      localizationsDelegates: testLocalizationsDelegates,
      supportedLocales: testSupportedLocales,
      home: MobileTableManagementScreen(),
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

List<String> _shown() => [
      for (final n in _names)
        if (find.text(n).evaluate().isNotEmpty) n,
    ];

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));
  tearDown(() => PosTheme.applyMainColor(const Color(0xFF009688)));

  testWidgets(
      'shows All plus one chip per status under the search box, with All '
      'selected and every table listed', (tester) async {
    await _open(tester, _mixed);

    for (final label in [
      'All',
      'Available',
      'Occupied',
      'Reserved',
      'Out of order',
    ]) {
      expect(_chip(label), findsOneWidget, reason: label);
    }
    expect(_on(tester, 'All'), isTrue);
    expect(_on(tester, 'Occupied'), isFalse);
    expect(_shown(), _names);

    // Under the search field.
    expect(tester.getTopLeft(_chip('All')).dy,
        greaterThan(tester.getBottomLeft(find.byType(TextField)).dy));
  });

  testWidgets('picking a status lists only those tables; All brings them back',
      (tester) async {
    await _open(tester, _mixed);

    await _pick(tester, 'Occupied');
    expect(_shown(), ['Table A1', 'Bar 1']);
    expect(_on(tester, 'Occupied'), isTrue);
    expect(_on(tester, 'All'), isFalse);

    await _pick(tester, 'Available');
    expect(_shown(), ['Bar 2', 'Outdoor 1']);

    await _pick(tester, 'Reserved');
    expect(_shown(), ['Outdoor 2']);

    await _pick(tester, 'Out of order');
    expect(_shown(), ['Outdoor 3']);

    await _pick(tester, 'All');
    expect(_shown(), _names);
  });

  testWidgets(
      'a status with no tables says "No tables found" (not the empty-setup '
      'message), and All brings the list back', (tester) async {
    await _open(tester, [
      _table(1, 'Table A1', 'AVAILABLE'),
      _table(2, 'Bar 1', 'AVAILABLE'),
    ]);

    await _pick(tester, 'Occupied');
    expect(find.text('No tables found'), findsOneWidget);
    expect(find.text('Table A1'), findsNothing);

    await _pick(tester, 'All');
    expect(find.text('No tables found'), findsNothing);
    expect(find.text('Table A1'), findsOneWidget);
  });

  testWidgets('works together with the search box', (tester) async {
    await _open(tester, _mixed);

    await _pick(tester, 'Available');
    await tester.enterText(find.byType(TextField), 'Outdoor');
    await tester.pumpAndSettle();

    // Search matches Outdoor 1/2/3; the status keeps only the available one.
    expect(_shown(), ['Outdoor 1']);

    // Clearing the search keeps the status filter.
    await tester.enterText(find.byType(TextField), '');
    await tester.pumpAndSettle();
    expect(_shown(), ['Bar 2', 'Outdoor 1']);
  });

  testWidgets('the picked chip is a solid, fully opaque main-color fill',
      (tester) async {
    const orange = Color(0xFFFF9800);
    PosTheme.applyMainColor(orange);
    await _open(tester, _mixed);

    Color? fillOf(String label) => (tester
            .widget<AnimatedContainer>(find.descendant(
              of: _chip(label),
              matching: find.byType(AnimatedContainer),
            ))
            .decoration! as BoxDecoration)
        .color;

    expect(fillOf('All'), orange);
    expect(fillOf('Occupied'), isNot(orange));

    await _pick(tester, 'Occupied');
    expect(fillOf('Occupied'), orange);
    expect(fillOf('Occupied')!.a, 1.0);
    expect(fillOf('All'), isNot(orange));
  });

  testWidgets(
      'on a narrow phone the chips wrap onto a second line — every chip stays '
      'on screen, nothing overflows', (tester) async {
    await _open(tester, _mixed, size: const Size(320, 1000));

    expect(tester.takeException(), isNull);
    for (final label in ['All', 'Available', 'Occupied', 'Reserved', 'Out of order']) {
      final box = tester.getRect(_chip(label));
      expect(box.left, greaterThanOrEqualTo(0), reason: label);
      expect(box.right, lessThanOrEqualTo(320), reason: label);
    }
    // They can't all fit one line at 320px.
    expect(tester.getCenter(_chip('Out of order')).dy,
        greaterThan(tester.getCenter(_chip('All')).dy));

    await _pick(tester, 'Out of order');
    expect(_shown(), ['Outdoor 3']);
  });
}
