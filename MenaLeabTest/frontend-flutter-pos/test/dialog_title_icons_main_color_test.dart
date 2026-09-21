// The title icons of the Notifications, Customer Display and Phone scanner
// dialogs — bell + refresh, TV, phone — follow the configurable main color
// (`PosTheme.primaryGreen`). The TV and phone used a fixed `Colors.green`, the
// bell and refresh a fixed `Colors.black`, so with a blue main color they
// stayed green/black.
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:frontend_flutter_pos/core/config/pos_theme.dart';
import 'package:frontend_flutter_pos/features/pos/providers/order_notifications_provider.dart';
import 'package:frontend_flutter_pos/features/pos/widgets/order_notifications_button.dart';

import 'test_l10n_helper.dart';

const _orange = Color(0xFFFF9800);

class _SeededNotifier extends OrderNotificationsNotifier {
  _SeededNotifier(super.ref)
      : super(eventsOverride: const Stream.empty()) {
    state = const OrderNotificationsState();
  }
}

Icon _dialogIcon(WidgetTester tester, IconData icon) => tester.widget<Icon>(
      find.descendant(
        of: find.byType(AlertDialog),
        matching: find.byIcon(icon),
      ),
    );

void main() {
  tearDown(() => PosTheme.applyMainColor(const Color(0xFF009688)));

  group('Notifications dialog', () {
    Future<void> openDialog(WidgetTester tester) async {
      await tester.pumpWidget(ProviderScope(
        overrides: [
          orderNotificationsProvider
              .overrideWith((ref) => _SeededNotifier(ref)),
        ],
        child: MaterialApp(
          localizationsDelegates: testLocalizationsDelegates,
          supportedLocales: testSupportedLocales,
          home: Scaffold(
            appBar: AppBar(actions: const [OrderNotificationsButton()]),
          ),
        ),
      ));
      await tester.tap(find.byIcon(Icons.notifications_none));
      await tester.pumpAndSettle();
      expect(find.byType(AlertDialog), findsOneWidget);
    }

    testWidgets('the bell and refresh icons follow the main color',
        (tester) async {
      PosTheme.applyMainColor(_orange);
      await openDialog(tester);

      expect(_dialogIcon(tester, Icons.notifications_none).color, _orange);
      expect(_dialogIcon(tester, Icons.refresh).color, _orange);
    });

    testWidgets('and follow it when it changes', (tester) async {
      const blue = Color(0xFF007BFF);
      PosTheme.applyMainColor(blue);
      await openDialog(tester);

      expect(_dialogIcon(tester, Icons.notifications_none).color, blue);
      expect(_dialogIcon(tester, Icons.refresh).color, blue);
    });
  });

  // Opening the Customer Display / Phone scanner dialogs starts a live
  // WebSocket session through a relay client the widget creates itself (no
  // seam to fake it), so they can't be pumped in a widget test. Their title
  // icons are guarded at the source instead.
  group('Customer Display and Phone scanner dialogs (source guard)', () {
    String titleIconBlock(String path, String icon) {
      final source = File(path).readAsStringSync();
      final at = source.indexOf('Icons.$icon,');
      expect(at, isNonNegative, reason: '$path should show Icons.$icon');
      return source.substring(at, at + 80);
    }

    test('the TV icon uses the main color', () {
      final block = titleIconBlock(
          'lib/features/pos/widgets/customer_display_status_button.dart', 'tv');
      expect(block, contains('PosTheme.primaryGreen'));
      expect(block, isNot(contains('Colors.green')));
    });

    test('the phone icon uses the main color', () {
      final block = titleIconBlock(
          'lib/features/pos/widgets/phone_scanner_receiver_button.dart',
          'phone_android');
      expect(block, contains('PosTheme.primaryGreen'));
      expect(block, isNot(contains('Colors.green')));
    });
  });
}
