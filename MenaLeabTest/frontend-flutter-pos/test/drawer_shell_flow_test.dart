import 'fixtures/role_permissions.dart';
import 'package:frontend_flutter_pos/core/models/auth_models.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:frontend_flutter_pos/core/providers/auth_provider.dart';
import 'package:frontend_flutter_pos/core/providers/company_provider.dart';
import 'package:frontend_flutter_pos/features/pos/screens/_pos_drawer.dart';
import 'package:frontend_flutter_pos/features/pos/screens/drawer_shell.dart';
import 'package:frontend_flutter_pos/l10n/generated/app_localizations.dart';
import 'package:flutter_localizations/flutter_localizations.dart';

final _routes = <String, WidgetBuilder>{
  '/open-tickets': (c) => const Scaffold(body: Text('HELD PAGE')),
  '/report-sales-summary': (c) => const Scaffold(body: Text('SUMMARY PAGE')),
};

void main() {
  testWidgets('register -> held tickets -> register', (tester) async {
    tester.view.physicalSize = const Size(1600, 1000);
    tester.view.devicePixelRatio = 1;
    await tester.pumpWidget(ProviderScope(
      overrides: [
        companyProfileProvider.overrideWith((ref) async => {}),
        currentUserProvider.overrideWithValue(const User(id: 1, email: 'manager@k', fullName: 'Manager', roles: ['MANAGER'], permissions: kManagerPermissions)),
      ],
      child: MaterialApp(
        localizationsDelegates: const [
          AppLocalizations.delegate,
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
        ],
        supportedLocales: const [Locale('en')],
        onGenerateRoute: (s) {
          if (!_routes.containsKey(s.name)) return null;
          return PageRouteBuilder<void>(
            settings: s,
            transitionDuration: Duration.zero,
            reverseTransitionDuration: Duration.zero,
            pageBuilder: (c, _, __) =>
                DrawerShell(initialRoute: s.name!, routes: _routes),
          );
        },
        home: Scaffold(
          appBar: AppBar(title: const Text('POS')),
          drawer: const PosDrawer(),
          body: const Text('POS BODY'),
        ),
      ),
    ));
    await tester.pumpAndSettle();
    final scaffold = tester.firstState<ScaffoldState>(find.byType(Scaffold));
    scaffold.openDrawer();
    await tester.pumpAndSettle();
    await tester.tap(find.text('Held Tickets'));
    await tester.pumpAndSettle();
    expect(find.text('HELD PAGE'), findsOneWidget);
    // The page must fill the window (a 0x0 Stack once blanked the app).
    expect(tester.getSize(find.byType(DrawerShell)), const Size(1600, 1000));
    expect(tester.getSize(find.text('HELD PAGE')).width, greaterThan(0));
    expect(
      tester.getSize(find.byKey(const ValueKey('/open-tickets'))),
      const Size(1600, 1000),
    );
    await tester.tap(find.text('Register'));
    await tester.pumpAndSettle();
    expect(find.text('POS BODY'), findsOneWidget);

    // Second round trip, switching pages inside the shell first.
    scaffold.openDrawer();
    await tester.pumpAndSettle();
    await tester.tap(find.text('Reports'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Sales Summary'));
    await tester.pump();
    expect(find.text('SUMMARY PAGE'), findsOneWidget);
    // The tapped entry is highlighted immediately, with no reopen needed.
    expect(
      tester
          .widget<ListTile>(find.widgetWithText(ListTile, 'Sales Summary'))
          .selected,
      isTrue,
    );
    await tester.tap(find.text('Held Tickets'));
    await tester.pumpAndSettle();
    expect(find.text('HELD PAGE'), findsOneWidget);
    // Close the shell drawer by tapping the scrim, then reopen via menu icon.
    await tester.tapAt(const Offset(1200, 500));
    await tester.pumpAndSettle();
    expect(find.text('Register'), findsNothing);
    await tester.tap(find.byIcon(Icons.menu));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Register'));
    await tester.pumpAndSettle();
    expect(find.text('POS BODY'), findsOneWidget);
    expect(find.text('Register'), findsNothing);
  });
}
