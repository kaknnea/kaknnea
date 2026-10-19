import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:frontend_flutter_mobile_app/core/models/auth_models.dart';
import 'package:frontend_flutter_mobile_app/core/providers/auth_provider.dart';
import 'package:frontend_flutter_mobile_app/core/services/api_service.dart';
import 'package:frontend_flutter_mobile_app/features/pos/screens/pos_settings_screen.dart';
import 'package:frontend_flutter_mobile_app/features/pos/services/settings_service.dart';
import 'package:frontend_flutter_mobile_app/l10n/generated/app_localizations_en.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'fixtures/role_permissions.dart';
import 'package:frontend_flutter_mobile_app/l10n/generated/app_localizations.dart';

class _Dead implements HttpClientAdapter {
  @override
  Future<ResponseBody> fetch(options, requestStream, cancelFuture) async => ResponseBody.fromString('{}', 500);
  @override
  void close({bool force = false}) {}
}

class _FakeSettings extends SettingsService {
  _FakeSettings({this.currency = 'KHR', this.cashOut = 400000, this.discount = 10, this.refund = 400000}) : super(ApiService());
  final String currency;
  final num cashOut;
  final num discount;
  final num refund;
  final List<Map<String, dynamic>> updates = [];

  @override
  Future<Map<String, dynamic>> getPosSettings() async =>
      {'discountLimitPercent': discount, 'cashOutLimit': cashOut, 'refundApprovalLimit': refund, 'currency': currency};
  @override
  Future<Map<String, dynamic>> getDiscountPresets() async => {'presets': []};
  @override
  Future<Map<String, dynamic>> getGeneral() async => {'kitchenSendEnabled': false};
  @override
  Future<Map<String, dynamic>> updateGeneral(Map<String, dynamic> request) async => request;
  @override
  Future<Map<String, dynamic>> updatePosSettings(Map<String, dynamic> request) async {
    updates.add(request);
    return request;
  }
}

User _user(String role) =>
    User(id: 1, email: '$role@k', fullName: role, roles: [role], permissions: kRolePermissions[role]);

final _l10n = AppLocalizationsEn();

Future<void> _pump(WidgetTester tester, _FakeSettings fake, User user) async {
  SharedPreferences.setMockInitialValues({});
  tester.view.physicalSize = const Size(1000, 6000);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(ProviderScope(
    overrides: [
      settingsServiceProvider.overrideWithValue(fake),
      currentUserProvider.overrideWithValue(user),
      apiServiceProvider.overrideWithValue(ApiService.forTesting(Dio(BaseOptions(baseUrl: 'http://pos.test'))..httpClientAdapter = _Dead())),
    ],
    child: const MaterialApp(
      locale: Locale('en'),
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      home: PosSettingsScreen(),
    ),
  ));
  await tester.pumpAndSettle();
}

Finder _field(String label) => find.widgetWithText(TextField, label);

void main() {
  testWidgets('shows the discount and cash-out limits the server holds, with the store currency in the label', (tester) async {
    await _pump(tester, _FakeSettings(), _user('SYSTEM_ADMIN'));
    expect(find.text(_l10n.approvalLimitsTitle), findsOneWidget);
    expect(_field(_l10n.approvalLimitDiscountLabel), findsOneWidget);
    expect(_field(_l10n.approvalLimitCashOutLabel('KHR')), findsOneWidget);
    expect(tester.widget<TextField>(_field(_l10n.approvalLimitDiscountLabel)).controller!.text, '10');
    expect(tester.widget<TextField>(_field(_l10n.approvalLimitCashOutLabel('KHR'))).controller!.text, '400000');
    expect(tester.widget<TextField>(_field(_l10n.approvalLimitRefundLabel('KHR'))).controller!.text, '400000');
  });

  testWidgets('a USD store shows USD', (tester) async {
    await _pump(tester, _FakeSettings(currency: 'USD', cashOut: 100), _user('SYSTEM_ADMIN'));
    expect(_field(_l10n.approvalLimitCashOutLabel('USD')), findsOneWidget);
    expect(tester.widget<TextField>(_field(_l10n.approvalLimitCashOutLabel('USD'))).controller!.text, '100');
  });

  testWidgets('with SETTINGS_MANAGE the limits can be changed and are saved to PUT /api/settings/pos', (tester) async {
    final fake = _FakeSettings();
    await _pump(tester, fake, _user('SYSTEM_ADMIN'));
    await tester.enterText(_field(_l10n.approvalLimitDiscountLabel), '15');
    await tester.enterText(_field(_l10n.approvalLimitCashOutLabel('KHR')), '250000');
    await tester.enterText(_field(_l10n.approvalLimitRefundLabel('KHR')), '300000');
    await tester.tap(find.byIcon(Icons.save).first);
    await tester.pumpAndSettle();
    expect(fake.updates, hasLength(1));
    expect(fake.updates.single['discountLimitPercent'], 15.0);
    expect(fake.updates.single['cashOutLimit'], 250000.0);
    expect(fake.updates.single['refundApprovalLimit'], 300000.0);
  });

  testWidgets('an invalid limit is refused before anything is sent', (tester) async {
    final fake = _FakeSettings();
    await _pump(tester, fake, _user('SYSTEM_ADMIN'));
    await tester.enterText(_field(_l10n.approvalLimitDiscountLabel), '150');
    await tester.tap(find.byIcon(Icons.save).first);
    await tester.pumpAndSettle();
    expect(find.text(_l10n.approvalLimitDiscountInvalid), findsOneWidget);
    tester.state<ScaffoldMessengerState>(find.byType(ScaffoldMessenger)).clearSnackBars();
    await tester.pumpAndSettle();
    await tester.enterText(_field(_l10n.approvalLimitDiscountLabel), '10');
    await tester.enterText(_field(_l10n.approvalLimitCashOutLabel('KHR')), '-5');
    await tester.tap(find.byIcon(Icons.save).first);
    await tester.pumpAndSettle();
    expect(find.text(_l10n.approvalLimitCashOutInvalid), findsOneWidget);
    tester.state<ScaffoldMessengerState>(find.byType(ScaffoldMessenger)).clearSnackBars();
    await tester.pumpAndSettle();
    await tester.enterText(_field(_l10n.approvalLimitCashOutLabel('KHR')), '400000');
    await tester.enterText(_field(_l10n.approvalLimitRefundLabel('KHR')), '-1');
    await tester.tap(find.byIcon(Icons.save).first);
    await tester.pumpAndSettle();
    expect(find.text(_l10n.approvalLimitRefundInvalid), findsOneWidget);
    tester.state<ScaffoldMessengerState>(find.byType(ScaffoldMessenger)).clearSnackBars();
    await tester.pumpAndSettle();
    await tester.enterText(_field(_l10n.approvalLimitRefundLabel('KHR')), '5');
    await tester.enterText(_field(_l10n.approvalLimitCashOutLabel('KHR')), 'abc');
    await tester.tap(find.byIcon(Icons.save).first);
    await tester.pumpAndSettle();
    expect(fake.updates, isEmpty);
  });

  testWidgets('without SETTINGS_MANAGE the limits are visible but read only, and are not sent', (tester) async {
    final fake = _FakeSettings();
    await _pump(tester, fake, _user('CASHIER'));
    expect(tester.widget<TextField>(_field(_l10n.approvalLimitDiscountLabel)).enabled, isFalse);
    expect(tester.widget<TextField>(_field(_l10n.approvalLimitCashOutLabel('KHR'))).enabled, isFalse);
    expect(tester.widget<TextField>(_field(_l10n.approvalLimitRefundLabel('KHR'))).enabled, isFalse);
    expect(find.text(_l10n.approvalLimitsReadOnly), findsOneWidget);
    await tester.tap(find.byIcon(Icons.save).first);
    await tester.pumpAndSettle();
    expect(fake.updates.single.containsKey('discountLimitPercent'), isFalse);
    expect(fake.updates.single.containsKey('cashOutLimit'), isFalse);
    expect(fake.updates.single.containsKey('refundApprovalLimit'), isFalse);
  });
}
