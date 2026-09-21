import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:frontend_flutter_mobile/features/pos/models/customer_models.dart';
import 'package:frontend_flutter_mobile/features/pos/models/loyalty_models.dart';
import 'package:frontend_flutter_mobile/features/pos/providers/customer_provider.dart';
import 'package:frontend_flutter_mobile/features/pos/screens/reward_picker_screen.dart';
import 'package:frontend_flutter_mobile/features/pos/services/loyalty_service.dart';

import 'test_l10n_helper.dart';

const _customer = Customer(
  id: 1,
  creditLimit: 0,
  creditBalance: 0,
  type: 'WALK_IN',
  status: 'ACTIVE',
  nameEn: 'Test Customer',
  displayName: 'Test Customer',
  loyaltyPoints: 500,
);

final _rewards = <Reward>[
  // Minimum order enforced.
  const Reward(
    id: 1,
    nameEn: 'Needs big order',
    pointsCost: 100,
    discountType: 'FIXED',
    discountValue: 5000,
    minOrderAmount: 50000,
    minOrderRequired: true,
  ),
  // Amount still stored, but the requirement is switched off.
  const Reward(
    id: 2,
    nameEn: 'Amount kept but off',
    pointsCost: 100,
    discountType: 'FIXED',
    discountValue: 1000,
    minOrderAmount: 50000,
    minOrderRequired: false,
  ),
  // Not enough points, regardless of the order total.
  const Reward(
    id: 3,
    nameEn: 'Too many points',
    pointsCost: 900,
    discountType: 'FIXED',
    discountValue: 1000,
  ),
];

Future<void> _pump(WidgetTester tester, {required double subtotal}) async {
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        rewardsProvider.overrideWith((ref) async => _rewards),
        customerByIdProvider.overrideWith((ref, id) async => _customer),
      ],
      child: MaterialApp(
        localizationsDelegates: testLocalizationsDelegates,
        supportedLocales: testSupportedLocales,
        home: RewardPickerScreen(customerId: 1, subtotal: subtotal),
      ),
    ),
  );
  await tester.pumpAndSettle();
}

bool _enabled(WidgetTester tester, String title) =>
    tester.widget<ListTile>(find.widgetWithText(ListTile, title)).enabled;

void main() {
  testWidgets('order below a required minimum locks that reward only, even '
      'with enough points', (tester) async {
    await _pump(tester, subtotal: 20000);

    expect(_enabled(tester, 'Needs big order'), isFalse);
    expect(_enabled(tester, 'Amount kept but off'), isTrue);
    expect(_enabled(tester, 'Too many points'), isFalse);
  });

  testWidgets('order reaching the required minimum unlocks the reward', (
    tester,
  ) async {
    await _pump(tester, subtotal: 60000);

    expect(_enabled(tester, 'Needs big order'), isTrue);
  });

  testWidgets('a locked-by-order reward shows its requirement; a switched-off '
      'one does not', (tester) async {
    await _pump(tester, subtotal: 20000);

    expect(
      find.descendant(
        of: find.widgetWithText(ListTile, 'Needs big order'),
        matching: find.textContaining('order total'),
      ),
      findsOneWidget,
    );
    expect(
      find.descendant(
        of: find.widgetWithText(ListTile, 'Amount kept but off'),
        matching: find.textContaining('order total'),
      ),
      findsNothing,
    );
  });
}
