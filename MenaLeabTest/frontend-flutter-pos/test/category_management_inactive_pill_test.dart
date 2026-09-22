// The "Inactive" pill shown for a toggled-off category must follow the
// app's live main color (PosTheme.primaryGreen) — same as every other
// status pill in the app — instead of a fixed grey regardless of what main
// color is picked in Settings.
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:frontend_flutter_pos/core/config/pos_theme.dart';
import 'package:frontend_flutter_pos/core/services/api_service.dart';
import 'package:frontend_flutter_pos/features/pos/models/product_models.dart';
import 'package:frontend_flutter_pos/features/pos/screens/category_management_screen.dart';
import 'package:frontend_flutter_pos/features/pos/services/category_service.dart';

import 'test_l10n_helper.dart';

class _FakeCategoryService extends CategoryService {
  _FakeCategoryService() : super(ApiService());

  @override
  Future<List<Category>> list() async => [
        Category(id: 1, nameEn: 'Food', nameKm: 'អាហារ', active: true),
        Category(id: 2, nameEn: 'Desserts', nameKm: 'បង្អែម', active: false),
      ];
}

void main() {
  testWidgets(
      "the inactive category's pill background/text track "
      'PosTheme.primaryGreen, not a fixed grey', (tester) async {
    addTearDown(() => PosTheme.applyMainColor(const Color(0xFF009688)));

    // A non-default main color, so a fixed-grey regression can't pass by
    // coincidentally matching the default teal.
    PosTheme.applyMainColor(const Color(0xFFFF9800)); // orange

    await tester.pumpWidget(ProviderScope(
      overrides: [
        categoryServiceProvider.overrideWithValue(_FakeCategoryService()),
      ],
      child: MaterialApp(
        localizationsDelegates: testLocalizationsDelegates,
        supportedLocales: testSupportedLocales,
        home: const CategoryManagementScreen(),
      ),
    ));
    await tester.pumpAndSettle();

    // Only the inactive category ("Desserts") gets the pill at all.
    expect(find.text('Inactive'), findsOneWidget);

    final pillContainer = tester.widget<Container>(
      find.ancestor(
        of: find.text('Inactive'),
        matching: find.byType(Container),
      ),
    );
    final decoration = pillContainer.decoration as BoxDecoration;
    expect((decoration.color!.a - 0.12).abs() < 0.01, isTrue);
    expect(decoration.color!.r, PosTheme.primaryGreen.r);
    expect(decoration.color!.g, PosTheme.primaryGreen.g);
    expect(decoration.color!.b, PosTheme.primaryGreen.b);

    final label = tester.widget<Text>(find.text('Inactive'));
    expect(label.style!.color, PosTheme.primaryGreen);
  });
}
