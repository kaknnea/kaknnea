import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:frontend_flutter_mobile_app/core/models/auth_models.dart';
import 'package:frontend_flutter_mobile_app/core/providers/currency_provider.dart';
import 'package:frontend_flutter_mobile_app/core/services/api_service.dart';
import 'package:frontend_flutter_mobile_app/core/services/auth_service.dart';
import 'package:frontend_flutter_mobile_app/features/shell/company_logo_avatar.dart';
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
  tester.view.physicalSize = const Size(360, 1400);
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
            User(id: 1, email: 'a@b.c', fullName: 'Sok Dara', roles: roles),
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
  for (final t in ['Items', 'Employees']) {
    await tester.tap(find.text(t).first);
    await tester.pumpAndSettle();
  }
}

void main() {
  testWidgets('a cashier does not see Discounts or the Order Audit Log', (
    tester,
  ) async {
    await _pump(tester, ['CASHIER']);
    await _expandAll(tester);
    expect(find.text('Test Shop'), findsOneWidget);
    expect(find.text('Discounts'), findsNothing);
    expect(find.text('Order Audit Log'), findsNothing);
    expect(find.text('Item List'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('an owner sees Discounts and the Order Audit Log', (
    tester,
  ) async {
    await _pump(tester, ['OWNER']);
    await _expandAll(tester);
    expect(find.text('Discounts'), findsOneWidget);
    expect(find.text('Order Audit Log'), findsOneWidget);
    expect(find.text('Role'), findsOneWidget);
    expect(tester.takeException(), isNull);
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
