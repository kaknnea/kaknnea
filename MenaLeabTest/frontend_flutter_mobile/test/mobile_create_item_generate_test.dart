import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:frontend_flutter_mobile/core/services/api_service.dart';
import 'package:frontend_flutter_mobile/features/catalog_management/screens/mobile_create_item_screen.dart';
import 'package:frontend_flutter_mobile/features/pos/models/modifier_models.dart';
import 'package:frontend_flutter_mobile/features/pos/models/product_models.dart';
import 'package:frontend_flutter_mobile/features/pos/models/unit_models.dart';
import 'package:frontend_flutter_mobile/features/pos/services/modifier_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/product_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/unit_service.dart';

import 'test_l10n_helper.dart';

class _FakeProductService extends ProductService {
  int skuCalls = 0;
  int barcodeCalls = 0;
  bool failGenerate = false;

  @override
  Future<List<Product>> getProducts({
    String? query,
    int? categoryId,
    int page = 0,
    int size = 100,
  }) async => const [];

  @override
  Future<List<Category>> getCategories() async => const [];

  @override
  Future<String> generateSku() async {
    skuCalls++;
    if (failGenerate) throw Exception('backend unreachable');
    return 'SKU-FROM-BACKEND';
  }

  @override
  Future<String> generateBarcode() async {
    barcodeCalls++;
    if (failGenerate) throw Exception('backend unreachable');
    return '4006381333931';
  }
}

class _FakeUnitService extends UnitService {
  _FakeUnitService() : super(ApiService());

  @override
  Future<List<Unit>> list({
    String query = '',
    bool? active,
    int page = 0,
    int size = 200,
  }) async => const [];
}

class _FakeModifierService implements ModifierService {
  @override
  Future<List<ModifierGroupResponse>> getGroups() async => const [];

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      throw UnimplementedError('${invocation.memberName}');
}

Future<_FakeProductService> _pump(WidgetTester tester) async {
  tester.view.physicalSize = const Size(800, 3000);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.reset);

  final products = _FakeProductService();
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        productServiceProvider.overrideWithValue(products),
        unitServiceProvider.overrideWithValue(_FakeUnitService()),
        modifierServiceProvider.overrideWithValue(_FakeModifierService()),
      ],
      child: const MaterialApp(
        localizationsDelegates: testLocalizationsDelegates,
        supportedLocales: testSupportedLocales,
        home: MobileCreateItemScreen(),
      ),
    ),
  );
  await tester.pumpAndSettle();
  return products;
}

TextField _fieldByLabel(WidgetTester tester, String label) => tester.widget<TextField>(
  find.descendant(
    of: find.widgetWithText(TextFormField, label),
    matching: find.byType(TextField),
  ),
);

void main() {
  testWidgets('the SKU generate button fills the SKU field from the '
      'backend, overwriting whatever was typed', (tester) async {
    final products = await _pump(tester);

    await tester.enterText(
      find.widgetWithText(TextFormField, 'SKU'),
      'typed-by-hand',
    );
    await tester.tap(find.byTooltip('Generate SKU'));
    await tester.pumpAndSettle();

    expect(products.skuCalls, 1);
    expect(_fieldByLabel(tester, 'SKU').controller!.text, 'SKU-FROM-BACKEND');
  });

  testWidgets('the barcode generate button fills the barcode field', (
    tester,
  ) async {
    final products = await _pump(tester);

    await tester.tap(find.byTooltip('Generate barcode'));
    await tester.pumpAndSettle();

    expect(products.barcodeCalls, 1);
    expect(
      _fieldByLabel(tester, 'Barcode').controller!.text,
      '4006381333931',
    );
    // Generating one field never touches the other.
    expect(_fieldByLabel(tester, 'SKU').controller!.text, isEmpty);
  });

  testWidgets('a failed generation shows an error and leaves the field '
      'untouched (never a made-up value)', (tester) async {
    final products = await _pump(tester);
    products.failGenerate = true;

    await tester.enterText(find.widgetWithText(TextFormField, 'SKU'), 'keep-me');
    await tester.tap(find.byTooltip('Generate SKU'));
    await tester.pumpAndSettle();

    expect(find.textContaining("Couldn't generate a value"), findsOneWidget);
    expect(_fieldByLabel(tester, 'SKU').controller!.text, 'keep-me');
    // The button comes back (not stuck on the spinner) so it can be retried.
    expect(find.byTooltip('Generate SKU'), findsOneWidget);
  });
}
