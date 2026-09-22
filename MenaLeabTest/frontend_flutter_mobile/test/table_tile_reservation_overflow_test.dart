// Regression coverage for the reported bug: on the Tables tab
// (table_picker_screen.dart), a table with an active reservation showed a
// yellow/black "BOTTOM OVERFLOWED" stripe. TableTile adds a whole extra
// row (TableReservationBadge) only when a reservation is present — the
// GridView's fixed childAspectRatio sizes every cell the same regardless,
// so a cell sized to comfortably fit the common (no-reservation) case fell
// a few pixels short of the taller reservation case.
//
// This renders the exact grid/tile combination the real screen uses
// (same crossAxisCount, spacing, and aspect ratio) at a realistic phone
// width, rather than mounting the whole screen through its providers —
// the overflow is purely a layout property of that combination, so this
// is a more direct, more reliable test of it (see
// payment_screen_reward_broadcast_test.dart, frontend-flutter-pos, for
// what mounting a whole complex screen through Riverpod cost when it
// wasn't actually needed to prove the thing at hand).
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:frontend_flutter_mobile/core/config/pos_theme.dart';
import 'package:frontend_flutter_mobile/features/pos/models/reservation_models.dart';
import 'package:frontend_flutter_mobile/features/pos/models/table_models.dart';
import 'package:frontend_flutter_mobile/features/pos/widgets/table_tile.dart';

import 'test_l10n_helper.dart';

RestaurantTable _table(int id, String status) => RestaurantTable(
  id: id,
  tableNumber: '$id',
  displayName: 'Table $id',
  status: status,
  capacity: 4,
  isActive: true,
  createdAt: DateTime(2026),
  updatedAt: DateTime(2026),
  section: 'Main',
);

Reservation _reservation(int tableId) => Reservation(
  id: 1,
  tableId: tableId,
  customerName: 'Ann',
  customerPhone: '012345678',
  reservationDate: '2026-09-22',
  reservationTime: '18:00',
  guestCount: 2,
  status: ReservationStatus.confirmed,
);

/// Same delegate the real screen uses (table_picker_screen.dart) — see
/// this test file's own note on why the grid is reproduced directly
/// instead of mounting the whole screen.
Widget _grid(double aspectRatio) => MaterialApp(
  localizationsDelegates: testLocalizationsDelegates,
  supportedLocales: testSupportedLocales,
  home: Scaffold(
    body: GridView.count(
      crossAxisCount: 3,
      mainAxisSpacing: PosTheme.spacingSm,
      crossAxisSpacing: PosTheme.spacingSm,
      childAspectRatio: aspectRatio,
      padding: const EdgeInsets.all(PosTheme.spacingMd),
      children: [
        TableTile(table: _table(1, 'AVAILABLE'), onTap: () {}),
        TableTile(
          table: _table(2, 'RESERVED'),
          onTap: () {},
          reservation: _reservation(2),
        ),
        TableTile(table: _table(3, 'OCCUPIED'), onTap: () {}),
      ],
    ),
  ),
);

void main() {
  testWidgets(
    'a reserved table\'s extra badge row does not overflow its grid cell, '
    'at a realistic phone width',
    (tester) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      // The fixed value table_picker_screen.dart's GridView actually uses
      // today — change this alongside that file's own childAspectRatio if
      // it's ever deliberately retuned.
      await tester.pumpWidget(_grid(0.8));
      await tester.pump();

      expect(
        tester.takeException(),
        isNull,
        reason:
            'the reserved table\'s cell (extra TableReservationBadge row) '
            'must fit within the fixed-aspect-ratio grid cell',
      );
    },
  );

  testWidgets(
    'sanity check: the OLD aspect ratio (0.95) genuinely did overflow — '
    'confirms the test above is actually exercising the bug, not just '
    'always passing',
    (tester) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      await tester.pumpWidget(_grid(0.95));
      await tester.pump();

      expect(
        tester.takeException(),
        isNotNull,
        reason: '0.95 is the exact value that was shipped and reported '
            'overflowing — if this no longer overflows, the repro itself '
            '(not just the fix) has drifted and needs re-checking',
      );
    },
  );
}
