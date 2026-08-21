import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:frontend_flutter_pos/features/pos/models/cart_models.dart';
import 'package:frontend_flutter_pos/features/pos/widgets/qr_order_badge.dart';

import 'test_l10n_helper.dart';

void main() {
  group('HeldOrder.orderSource', () {
    test('isQrSelfOrder is true only for QR_SELF_ORDER', () {
      final qrOrder = HeldOrder.fromJson(const {
        'id': 1,
        'status': 'open',
        'orderSource': 'QR_SELF_ORDER',
      });
      final posOrder = HeldOrder.fromJson(const {
        'id': 2,
        'status': 'open',
        'orderSource': 'POS',
      });
      final legacyOrder = HeldOrder.fromJson(const {
        'id': 3,
        'status': 'open',
      });

      expect(qrOrder.isQrSelfOrder, isTrue);
      expect(posOrder.isQrSelfOrder, isFalse);
      // Tickets created before this field existed (or held offline) must
      // not be mistaken for QR orders.
      expect(legacyOrder.isQrSelfOrder, isFalse);
    });

    test('round-trips through toJson', () {
      final order = HeldOrder.fromJson(const {
        'id': 1,
        'status': 'open',
        'orderSource': 'QR_SELF_ORDER',
      });
      expect(order.toJson()['orderSource'], 'QR_SELF_ORDER');
    });
  });

  group('QrOrderBadge', () {
    testWidgets('renders the localized QR ORDER label', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          localizationsDelegates: testLocalizationsDelegates,
          supportedLocales: testSupportedLocales,
          home: Scaffold(body: QrOrderBadge()),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('QR ORDER'), findsOneWidget);
      expect(find.byIcon(Icons.qr_code_2), findsOneWidget);
    });
  });
}
