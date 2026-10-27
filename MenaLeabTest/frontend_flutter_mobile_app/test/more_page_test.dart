import 'fixtures/role_permissions.dart';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:frontend_flutter_mobile_app/core/models/auth_models.dart';
import 'package:frontend_flutter_mobile_app/core/providers/currency_provider.dart';
import 'package:frontend_flutter_mobile_app/core/services/api_service.dart';
import 'package:frontend_flutter_mobile_app/core/services/auth_service.dart';
import 'package:frontend_flutter_mobile_app/features/shell/company_logo_avatar.dart';
import 'package:frontend_flutter_mobile_app/features/pos/screens/store_settings_screen.dart';
import 'package:frontend_flutter_mobile_app/features/shell/more_page.dart';
import 'package:frontend_flutter_mobile_app/l10n/generated/app_localizations.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'support/fake_backend.dart';

/// Signs in as [user] without a backend: a token that never expires.
class _Auth extends AuthService {
  _Auth(this.user) : super(apiService);

  final User user;

  @override
  Future<String?> getToken() async {
    String b64(Object o) =>
        base64Url.encode(utf8.encode(jsonEncode(o))).replaceAll('=', '');
    return '${b64({'alg': 'none'})}.${b64({'exp': 4102444800})}.x';
  }

  @override
  Future<User?> getCurrentUser() async => user;
}

Future<void> _pump(WidgetTester tester, List<String> roles) async {
  SharedPreferences.setMockInitialValues({});
  tester.view.physicalSize = const Size(360, 4000);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  FakeBackend({
    '/api/settings/company-profile': {
      'businessName': 'Test Shop',
      'logoUrl': '',
    },
    '/api/settings/business': {'businessName': 'Test Shop'},
  }).install();
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        authServiceProvider.overrideWithValue(
          _Auth(
            User(id: 1, email: 'a@b.c', fullName: 'Sok Dara', roles: roles, permissions: permissionsForRoles(roles)),
          ),
        ),
        currencyCodeProvider.overrideWith((ref) async => 'USD'),
      ],
      child: MaterialApp(
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: const MorePage(),
      ),
    ),
  );
  await tester.pumpAndSettle();
}

Future<void> _expandAll(WidgetTester tester) async {
  // expand every menu this user has (the ones they do not have are simply not there)
  for (final t in ['Shifts', 'Tables', 'Items', 'Customers', 'Inventory Management', 'Employees', 'Settings']) {
    final f = find.text(t);
    if (f.evaluate().isEmpty) continue;
    await tester.ensureVisible(f.first);
    await tester.tap(f.first);
    await tester.pumpAndSettle();
  }
}

bool _shown(String text) => find.text(text, skipOffstage: false).evaluate().isNotEmpty;

void main() {
  testWidgets('a cashier sees only the till menus: shifts, customers and reservations (no Items, Discounts, Audit Log, Employees, Settings)', (
    tester,
  ) async {
    await _pump(tester, ['CASHIER']);
    await _expandAll(tester);
    expect(find.text('Test Shop'), findsOneWidget);
    expect(_shown('Shifts'), isTrue);
    expect(_shown('Customers'), isTrue);
    expect(_shown('Reservations'), isTrue, reason: 'inside the Tables menu, which holds only this entry for a cashier');
    expect(_shown('Table List'), isFalse);
    for (final hidden in ['Items', 'Discounts', 'Order Audit Log', 'Employees', 'Settings', 'Reports', 'Inventory Management']) {
      expect(_shown(hidden), isFalse, reason: hidden);
    }
    expect(tester.takeException(), isNull);
  });

  testWidgets('a manager sees Items with Discounts, the Audit Log, Reports and Employees but no role/user administration or Settings', (
    tester,
  ) async {
    await _pump(tester, ['MANAGER']);
    await _expandAll(tester);
    expect(find.text('Discounts'), findsOneWidget);
    expect(find.text('Order Audit Log'), findsOneWidget);
    expect(_shown('Reports'), isTrue);
    expect(_shown('Employees'), isTrue);
    expect(_shown('Role'), isFalse);
    expect(_shown('User Account'), isFalse);
    expect(_shown('Settings'), isFalse);
    expect(tester.takeException(), isNull);
  });

  testWidgets('an owner sees everything, including Role and Settings', (
    tester,
  ) async {
    await _pump(tester, ['OWNER']);
    await _expandAll(tester);
    expect(find.text('Discounts'), findsOneWidget);
    expect(find.text('Order Audit Log'), findsOneWidget);
    expect(find.text('Role'), findsOneWidget);
    expect(_shown('Settings'), isTrue);
    expect(tester.takeException(), isNull);
  });

  testWidgets('"Company & store settings" is its own entry under Settings, for those who hold SETTINGS_MANAGE', (tester) async {
    await _pump(tester, ['OWNER']);
    await _expandAll(tester);
    expect(find.text('Company & store settings'), findsOneWidget);
    await tester.ensureVisible(find.text('Company & store settings'));
    await tester.tap(find.text('Company & store settings'));
    await tester.pumpAndSettle();
    expect(find.byType(StoreSettingsScreen), findsOneWidget);
  });

  testWidgets('a cashier has no Settings menu, so no "Company & store settings" either', (tester) async {
    await _pump(tester, ['CASHIER']);
    await _expandAll(tester);
    expect(_shown('Company & store settings'), isFalse);
  });

  testWidgets('a system administrator sees user accounts, roles and settings, and nothing of the till or reports', (
    tester,
  ) async {
    await _pump(tester, ['SYSTEM_ADMIN']);
    await _expandAll(tester);
    expect(find.text('Role'), findsOneWidget);
    expect(find.text('User Account'), findsOneWidget);
    expect(_shown('Settings'), isTrue);
    for (final hidden in ['Shifts', 'Customers', 'Reports', 'Inventory Management', 'Tables', 'Discounts']) {
      expect(_shown(hidden), isFalse, reason: hidden);
    }
    // the system administrator holds the unit rights (V194), so the Items menu offers Units and nothing else
    expect(_shown('Units'), isTrue);
    expect(_shown('Add Item'), isFalse);
  });

  testWidgets('an accountant sees reports (cost included) and the valuation entry of Inventory only', (
    tester,
  ) async {
    await _pump(tester, ['ACCOUNTANT']);
    await _expandAll(tester);
    expect(_shown('Reports'), isTrue);
    expect(_shown('Inventory Valuation'), isTrue);
    expect(_shown('Stock Lookup'), isFalse);
    expect(_shown('Items'), isFalse);
    expect(_shown('Shifts'), isFalse);
  });

  testWidgets('the logo avatar falls back to the icon with no logo', (
    tester,
  ) async {
    await tester.pumpWidget(
      const MaterialApp(home: Scaffold(body: CompanyLogoAvatar(logoUrl: null))),
    );
    expect(find.byIcon(Icons.point_of_sale), findsOneWidget);
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(body: CompanyLogoAvatar(logoUrl: '')),
      ),
    );
    expect(find.byIcon(Icons.point_of_sale), findsOneWidget);
  });
}
