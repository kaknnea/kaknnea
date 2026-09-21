import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:frontend_flutter_mobile/core/providers/company_provider.dart';
import 'package:frontend_flutter_mobile/core/providers/currency_provider.dart';
import 'package:frontend_flutter_mobile/core/providers/khr_usd_exchange_rate_provider.dart';
import 'package:frontend_flutter_mobile/core/services/api_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/settings_service.dart';
import 'package:frontend_flutter_mobile/features/settings/screens/mobile_company_profile_screen.dart';
import 'package:frontend_flutter_mobile/features/settings/screens/mobile_currencies_screen.dart';

import 'test_l10n_helper.dart';

class _FakeSettingsService extends SettingsService {
  _FakeSettingsService({this.currencies = const []}) : super(ApiService());

  final List<Map<String, dynamic>> currencies;
  final List<({Object id, bool active})> statusCalls = [];
  final List<Map<String, dynamic>> companySaves = [];
  bool failStatus = false;

  @override
  Future<List<Map<String, dynamic>>> getCurrencies() async => currencies;

  @override
  Future<Map<String, dynamic>> updateCurrencyStatus(
    Object id,
    bool active,
  ) async {
    statusCalls.add((id: id, active: active));
    if (failStatus) throw Exception('backend unreachable');
    return {};
  }

  @override
  Future<Map<String, dynamic>> updateCompanyProfile(
    Map<String, dynamic> request,
  ) async {
    companySaves.add(request);
    return request;
  }
}

Map<String, dynamic> _currency(int id, String code, {bool active = true}) => {
  'id': id,
  'code': code,
  'name': code,
  'symbol': code,
  'exchangeRate': 1,
  'displayOrder': id,
  'defaultCurrency': id == 1,
  'active': active,
};

Widget _wrap(Widget home, List<Override> overrides) => ProviderScope(
  overrides: overrides,
  child: MaterialApp(
    localizationsDelegates: testLocalizationsDelegates,
    supportedLocales: testSupportedLocales,
    home: home,
  ),
);

void _tall(WidgetTester tester) {
  tester.view.physicalSize = const Size(800, 2400);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.reset);
}

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  group('currency active toggle', () {
    testWidgets('toggling a currency invalidates the cached tender '
        'currencies so checkout picks the change up without an app restart', (
      tester,
    ) async {
      _tall(tester);
      final settings = _FakeSettingsService(
        currencies: [_currency(1, 'USD'), _currency(2, 'KHR')],
      );
      var tenderBuilds = 0;
      await tester.pumpWidget(
        _wrap(const MobileCurrenciesScreen(), [
          settingsServiceProvider.overrideWithValue(settings),
          tenderCurrenciesProvider.overrideWith((ref) async {
            tenderBuilds++;
            return const {
              'USD': TenderCurrency(code: 'USD', symbol: r'$', ratePerUsd: 1),
            };
          }),
        ]),
      );
      await tester.pumpAndSettle();

      // Something (checkout) is already watching the cached value.
      final container = ProviderScope.containerOf(
        tester.element(find.byType(MobileCurrenciesScreen)),
      );
      container.listen(tenderCurrenciesProvider, (_, _) {});
      await tester.pumpAndSettle();
      expect(tenderBuilds, 1);

      await tester.tap(find.byType(Switch).at(1));
      await tester.pumpAndSettle();

      expect(settings.statusCalls, hasLength(1));
      expect(settings.statusCalls.single.id, 2);
      expect(settings.statusCalls.single.active, isFalse);
      expect(tenderBuilds, 2, reason: 'provider must have been invalidated');
    });

    testWidgets('a FAILED toggle reverts the switch and does not invalidate '
        '(nothing changed server-side)', (tester) async {
      _tall(tester);
      final settings = _FakeSettingsService(currencies: [_currency(1, 'USD')])
        ..failStatus = true;
      var tenderBuilds = 0;
      await tester.pumpWidget(
        _wrap(const MobileCurrenciesScreen(), [
          settingsServiceProvider.overrideWithValue(settings),
          tenderCurrenciesProvider.overrideWith((ref) async {
            tenderBuilds++;
            return const {};
          }),
        ]),
      );
      await tester.pumpAndSettle();
      final container = ProviderScope.containerOf(
        tester.element(find.byType(MobileCurrenciesScreen)),
      );
      container.listen(tenderCurrenciesProvider, (_, _) {});
      await tester.pumpAndSettle();
      expect(tenderBuilds, 1);

      await tester.tap(find.byType(Switch).first);
      await tester.pumpAndSettle();

      expect(tester.widget<Switch>(find.byType(Switch).first).value, isTrue);
      expect(tenderBuilds, 1);
    });
  });

  group('display exchange rate card', () {
    Future<ProviderContainer> pump(WidgetTester tester) async {
      _tall(tester);
      await tester.pumpWidget(
        _wrap(const MobileCurrenciesScreen(), [
          settingsServiceProvider.overrideWithValue(
            _FakeSettingsService(currencies: [_currency(1, 'USD')]),
          ),
        ]),
      );
      await tester.pumpAndSettle();
      return ProviderScope.containerOf(
        tester.element(find.byType(MobileCurrenciesScreen)),
      );
    }

    Finder rateField() =>
        find.widgetWithText(TextField, 'Exchange rate (per 1 USD)');

    testWidgets('saving a rate stores it device-locally (feeds the KHR '
        'receipt\'s USD line) and persists across restarts', (tester) async {
      final container = await pump(tester);
      expect(container.read(khrUsdExchangeRateProvider), isNull);

      await tester.enterText(rateField(), '4100');
      // The card's own Save (the list also has none, so it's the only one).
      await tester.tap(find.widgetWithText(FilledButton, 'Save'));
      await tester.pumpAndSettle();

      expect(container.read(khrUsdExchangeRateProvider), 4100);
      final prefs = await SharedPreferences.getInstance();
      expect(prefs.getDouble('exchange_rate_khr'), 4100);
    });

    testWidgets('an existing saved rate is shown when the screen opens', (
      tester,
    ) async {
      SharedPreferences.setMockInitialValues({'exchange_rate_khr': 4050.0});
      await pump(tester);
      // The value loads asynchronously from SharedPreferences.
      await tester.pumpAndSettle();

      expect(tester.widget<TextField>(rateField()).controller!.text, '4050');
    });

    testWidgets('a blank field clears the saved rate (the USD line simply '
        'stops printing)', (tester) async {
      SharedPreferences.setMockInitialValues({'exchange_rate_khr': 4000.0});
      final container = await pump(tester);
      await tester.pumpAndSettle();
      expect(container.read(khrUsdExchangeRateProvider), 4000);

      await tester.enterText(rateField(), '');
      await tester.tap(find.widgetWithText(FilledButton, 'Save'));
      await tester.pumpAndSettle();

      expect(container.read(khrUsdExchangeRateProvider), isNull);
      final prefs = await SharedPreferences.getInstance();
      expect(prefs.containsKey('exchange_rate_khr'), isFalse);
    });

    testWidgets('zero, negative or garbage is rejected and changes '
        'nothing', (tester) async {
      SharedPreferences.setMockInitialValues({'exchange_rate_khr': 4000.0});
      final container = await pump(tester);
      await tester.pumpAndSettle();

      for (final bad in ['0', '0.0', '.', '1.2.3']) {
        await tester.enterText(rateField(), bad);
        await tester.tap(find.widgetWithText(FilledButton, 'Save'));
        await tester.pumpAndSettle();
        expect(
          container.read(khrUsdExchangeRateProvider),
          4000,
          reason: '"$bad" must not overwrite the saved rate',
        );
      }
      expect(find.text('Please check the highlighted fields'), findsOneWidget);
    });

    testWidgets('what the user is typing is not overwritten when the saved '
        'value changes underneath them (e.g. it finishes loading late)', (
      tester,
    ) async {
      final container = await pump(tester);

      await tester.enterText(rateField(), '4200');
      // The stored value changes while the user is mid-edit.
      await container.read(khrUsdExchangeRateProvider.notifier).setRate(4300);
      await tester.pumpAndSettle();

      expect(tester.widget<TextField>(rateField()).controller!.text, '4200');
    });

    testWidgets('an untouched field DOES follow the stored value when it '
        'changes (so a late load populates it)', (tester) async {
      final container = await pump(tester);
      expect(tester.widget<TextField>(rateField()).controller!.text, isEmpty);

      await container.read(khrUsdExchangeRateProvider.notifier).setRate(4100);
      await tester.pumpAndSettle();

      expect(tester.widget<TextField>(rateField()).controller!.text, '4100');
    });
  });

  group('company profile: Menu URL', () {
    Future<_FakeSettingsService> pump(
      WidgetTester tester,
      Map<String, dynamic> company,
    ) async {
      _tall(tester);
      final settings = _FakeSettingsService();
      await tester.pumpWidget(
        _wrap(const MobileCompanyProfileScreen(), [
          settingsServiceProvider.overrideWithValue(settings),
          companyProfileProvider.overrideWith((ref) async => company),
        ]),
      );
      await tester.pumpAndSettle();
      return settings;
    }

    Finder menuField() => find.widgetWithText(TextFormField, 'Menu URL');

    testWidgets('the saved Menu URL is shown, and editing + saving sends '
        'it', (tester) async {
      final settings = await pump(tester, {
        'businessName': 'Cafe',
        'menuBaseUrl': 'https://menu.example.com',
      });
      expect(
        tester.widget<TextFormField>(menuField()).controller!.text,
        'https://menu.example.com',
      );

      await tester.enterText(menuField(), '  https://new.example.com  ');
      await tester.tap(find.widgetWithText(FilledButton, 'Save'));
      await tester.pumpAndSettle();

      expect(settings.companySaves.single['menuBaseUrl'], 'https://new.example.com');
    });

    testWidgets('saving WITHOUT touching it still sends the existing Menu URL '
        '— the backend overwrites whatever it is not sent, which would break '
        'every table QR code', (tester) async {
      final settings = await pump(tester, {
        'businessName': 'Cafe',
        'menuBaseUrl': 'https://menu.example.com',
      });

      await tester.tap(find.widgetWithText(FilledButton, 'Save'));
      await tester.pumpAndSettle();

      expect(
        settings.companySaves.single['menuBaseUrl'],
        'https://menu.example.com',
      );
    });

    testWidgets('fields this form does not edit (logo, KHQR image) are '
        'carried through unchanged instead of being wiped', (tester) async {
      final settings = await pump(tester, {
        'businessName': 'Cafe',
        'logoUrl': 'https://cdn.example.com/logo.png',
        'khqrImageUrl': 'https://cdn.example.com/khqr.png',
      });

      await tester.tap(find.widgetWithText(FilledButton, 'Save'));
      await tester.pumpAndSettle();

      final body = settings.companySaves.single;
      expect(body['logoUrl'], 'https://cdn.example.com/logo.png');
      expect(body['khqrImageUrl'], 'https://cdn.example.com/khqr.png');
    });

    testWidgets('a profile with no Menu URL yet saves it as blank, and a '
        'cleared field is saved as blank (not left stale)', (tester) async {
      final settings = await pump(tester, {
        'businessName': 'Cafe',
        'menuBaseUrl': 'https://old.example.com',
      });

      await tester.enterText(menuField(), '');
      await tester.tap(find.widgetWithText(FilledButton, 'Save'));
      await tester.pumpAndSettle();

      expect(settings.companySaves.single['menuBaseUrl'], '');
    });
  });
}
