// The Catalog Management hub's "Discounts" entry is OWNER/MANAGER-only —
// mirrors the backend's write guard on /api/discounts and source's
// _pos_drawer.dart `_itemsExpansionMenu` gate.

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:frontend_flutter_mobile/core/models/auth_models.dart';
import 'package:frontend_flutter_mobile/core/providers/auth_provider.dart';
import 'package:frontend_flutter_mobile/features/catalog_management/screens/mobile_catalog_management_hub_screen.dart';

import 'test_l10n_helper.dart';

Future<void> _pump(WidgetTester tester, List<String> roles) async {
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        currentUserProvider.overrideWithValue(
          User(id: 1, email: 'u@k.local', fullName: 'U', roles: roles),
        ),
      ],
      child: const MaterialApp(
        localizationsDelegates: testLocalizationsDelegates,
        supportedLocales: testSupportedLocales,
        home: MobileCatalogManagementHubScreen(),
      ),
    ),
  );
  await tester.pumpAndSettle();
}

void main() {
  for (final role in ['OWNER', 'MANAGER']) {
    testWidgets('$role sees the Discounts entry', (tester) async {
      await _pump(tester, [role]);
      expect(find.text('Discounts'), findsOneWidget);
    });
  }

  for (final role in ['CASHIER', 'ADMIN']) {
    testWidgets('$role does not see the Discounts entry', (tester) async {
      await _pump(tester, [role]);
      expect(find.text('Discounts'), findsNothing);
      // The rest of the hub is unaffected.
      expect(find.text('Categories'), findsOneWidget);
    });
  }
}
