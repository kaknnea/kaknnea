import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:frontend_flutter_mobile/core/services/api_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/settings_service.dart';
import 'package:frontend_flutter_mobile/features/settings/screens/mobile_pos_settings_screen.dart';

import 'test_l10n_helper.dart';

class _FakeSettingsService extends SettingsService {
  _FakeSettingsService(this.stored) : super(ApiService());

  final Map<String, dynamic> stored;
  final List<Map<String, dynamic>> saved = [];

  @override
  Future<Map<String, dynamic>> getPosSettings() async => stored;

  @override
  Future<Map<String, dynamic>> updatePosSettings(
    Map<String, dynamic> request,
  ) async {
    saved.add(request);
    return request;
  }

  @override
  Future<Map<String, dynamic>> getDiscountPresets() async => {
    'presets': const [],
  };
}

Future<_FakeSettingsService> _pump(
  WidgetTester tester, {
  Map<String, dynamic> stored = const {},
}) async {
  // The screen is one long ListView — a very tall surface builds every
  // section (incl. Loyalty at the bottom) without scrolling.
  tester.view.physicalSize = const Size(800, 4000);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.reset);

  final fake = _FakeSettingsService(stored);
  await tester.pumpWidget(
    ProviderScope(
      overrides: [settingsServiceProvider.overrideWithValue(fake)],
      child: const MaterialApp(
        localizationsDelegates: testLocalizationsDelegates,
        supportedLocales: testSupportedLocales,
        home: MobilePosSettingsScreen(),
      ),
    ),
  );
  await tester.pumpAndSettle();
  return fake;
}

/// The text field for [label] — matched by its decoration label so the test
/// reads like the UI.
Finder _field(String label) => find.widgetWithText(TextField, label);

Future<void> _tapSave(WidgetTester tester) async {
  await tester.tap(find.text('Save All Settings'));
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('shows the Loyalty section with the values loaded from the '
      'backend', (tester) async {
    await _pump(
      tester,
      stored: {
        'loyaltyEnabled': true,
        'loyaltyEarnRate': 500,
        'loyaltyMinRedeemPoints': 20,
        'loyaltyCombinedRedeemEnabled': false,
      },
    );

    expect(find.text('Loyalty'), findsOneWidget);
    expect(find.text('Enable loyalty points'), findsOneWidget);
    expect(
      tester
          .widget<TextField>(_field('Currency units per 1 point earned'))
          .controller!
          .text,
      '500',
    );
    expect(
      tester
          .widget<TextField>(
            _field('Minimum points balance required to redeem any reward'),
          )
          .controller!
          .text,
      '20',
    );
    final combined = tester.widget<SwitchListTile>(
      find.widgetWithText(
        SwitchListTile,
        'Allow loyalty on combined-table payments',
      ),
    );
    expect(combined.value, isFalse);
  });

  testWidgets('a backend with no loyalty values yet gets the defaults '
      '(enabled, 1000/point, no minimum, combined allowed)', (tester) async {
    final fake = await _pump(tester);

    expect(
      tester
          .widget<TextField>(_field('Currency units per 1 point earned'))
          .controller!
          .text,
      '1000',
    );
    await _tapSave(tester);
    final body = fake.saved.single;
    expect(body['loyaltyEnabled'], isTrue);
    expect(body['loyaltyEarnRate'], 1000);
    expect(body['loyaltyMinRedeemPoints'], 0);
    expect(body['loyaltyCombinedRedeemEnabled'], isTrue);
  });

  testWidgets('editing the loyalty fields saves them in the same single '
      'PUT payload as the rest of the POS settings', (tester) async {
    final fake = await _pump(tester);

    await tester.enterText(_field('Currency units per 1 point earned'), '250');
    await tester.enterText(
      _field('Minimum points balance required to redeem any reward'),
      '15',
    );
    await tester.tap(
      find.widgetWithText(
        SwitchListTile,
        'Allow loyalty on combined-table payments',
      ),
    );
    await tester.pumpAndSettle();
    await _tapSave(tester);

    expect(fake.saved, hasLength(1));
    final body = fake.saved.single;
    expect(body['loyaltyEarnRate'], 250);
    expect(body['loyaltyMinRedeemPoints'], 15);
    expect(body['loyaltyCombinedRedeemEnabled'], isFalse);
    // Rest of the settings still travel in the same payload.
    expect(body.containsKey('saleScreenLayout'), isTrue);
    expect(body.containsKey('lowStockAlert'), isTrue);
  });

  testWidgets('an earn rate of 0 (or blank) is rejected — the backend '
      'divides by it — and nothing is saved', (tester) async {
    final fake = await _pump(tester);

    await tester.enterText(_field('Currency units per 1 point earned'), '0');
    await _tapSave(tester);
    expect(fake.saved, isEmpty);
    expect(
      find.text('Currency units per point must be a whole number of at least 1'),
      findsOneWidget,
    );

    await tester.enterText(_field('Currency units per 1 point earned'), '');
    await _tapSave(tester);
    expect(fake.saved, isEmpty);

    // A valid value goes through afterwards.
    await tester.enterText(_field('Currency units per 1 point earned'), '1');
    await _tapSave(tester);
    expect(fake.saved.single['loyaltyEarnRate'], 1);
  });

  testWidgets('a blank minimum-points field is rejected rather than '
      'silently saved as something else', (tester) async {
    final fake = await _pump(tester);

    await tester.enterText(
      _field('Minimum points balance required to redeem any reward'),
      '',
    );
    await _tapSave(tester);
    expect(fake.saved, isEmpty);
    expect(
      find.text('Minimum points must be a whole number, 0 or more'),
      findsOneWidget,
    );
  });

  testWidgets('turning loyalty off hides its detail fields but still saves '
      'loyaltyEnabled=false (existing balances are untouched server-side)', (
    tester,
  ) async {
    final fake = await _pump(tester, stored: {'loyaltyEarnRate': 750});

    await tester.tap(
      find.widgetWithText(SwitchListTile, 'Enable loyalty points'),
    );
    await tester.pumpAndSettle();
    expect(_field('Currency units per 1 point earned'), findsNothing);
    expect(
      find.text('Allow loyalty on combined-table payments'),
      findsNothing,
    );

    await _tapSave(tester);
    final body = fake.saved.single;
    expect(body['loyaltyEnabled'], isFalse);
    // The hidden fields keep their loaded values (not reset to defaults).
    expect(body['loyaltyEarnRate'], 750);
  });
}
