// The shift screen pages a shift's cash events the way the POS grid pages the
// catalog: a first page, then the next one as the list is scrolled to the
// bottom, until a short page ends it. Ported from the paging tests in
// `frontend-flutter-pos/test/shift_screen_test.dart`.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:frontend_flutter_mobile/core/services/api_service.dart';
import 'package:frontend_flutter_mobile/features/pos/models/cash_event_model.dart';
import 'package:frontend_flutter_mobile/features/pos/models/shift_model.dart';
import 'package:frontend_flutter_mobile/features/pos/screens/shift_screen.dart';
import 'package:frontend_flutter_mobile/features/pos/services/cash_event_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/shift_service.dart';

import 'test_l10n_helper.dart';

class _OpenShiftService extends ShiftService {
  _OpenShiftService() : super(ApiService());

  final Shift _open = Shift(
    id: 7,
    status: 'OPEN',
    startTime: DateTime(2026, 9, 21, 9),
    openingFloat: 0,
  );

  @override
  Future<Shift?> getCurrentShift() async => _open;

  @override
  Future<Shift> openShift(double openingCash) => throw UnimplementedError();

  @override
  Future<Shift> closeShift(int shiftId, double closingCash) =>
      throw UnimplementedError();

  @override
  Future<Map<String, dynamic>> getClosePrecheck(int shiftId) async => const {};

  @override
  Future<List<Shift>> getShiftHistory() async => const [];
}

/// Serves [count] cash events (newest first, "Event 0" .. "Event N-1") one
/// page at a time, like the real backend, and records which pages were asked
/// for.
class _PagedCashEventService extends CashEventService {
  _PagedCashEventService(int count)
    : events = List.generate(
        count,
        (i) => CashEvent(
          id: '$i',
          type: CashEventType.saleCash,
          amount: 1000.0 + i,
          reason: 'Event $i',
          createdAt: DateTime(2026, 9, 21, 12).subtract(Duration(minutes: i)),
        ),
      );

  final List<CashEvent> events;
  final List<int> pagesRequested = [];

  /// When set, every page after the first waits for this to complete — lets
  /// a test look at the screen while the next page is still loading.
  Completer<void>? holdLaterPages;

  @override
  Future<List<CashEvent>> fetchByShift(int shiftId) async => events;

  @override
  Future<List<CashEvent>> fetchPageByShift(
    int shiftId, {
    int page = 0,
    int size = 20,
  }) async {
    pagesRequested.add(page);
    if (page > 0) await holdLaterPages?.future;
    return events.skip(page * size).take(size).toList();
  }

  @override
  Future<CashEvent> createForShift({
    required int shiftId,
    required CashEventType type,
    required double amount,
    String? reason,
  }) => throw UnimplementedError();
}

Widget _buildScreen(CashEventService cashEvents) => ProviderScope(
  overrides: [
    shiftServiceProvider.overrideWithValue(_OpenShiftService()),
    cashEventServiceProvider.overrideWithValue(cashEvents),
  ],
  child: const MaterialApp(
    localizationsDelegates: testLocalizationsDelegates,
    supportedLocales: testSupportedLocales,
    home: ShiftScreen(),
  ),
);

void main() {
  testWidgets(
    'pages like the POS catalog: a first page, then the next one as the '
    'list is scrolled to the bottom, until a short page ends it',
    (tester) async {
      final service = _PagedCashEventService(45);
      await tester.pumpWidget(_buildScreen(service));
      await tester.pumpAndSettle();

      // Only the first page was fetched, and only its rows are on screen.
      expect(service.pagesRequested, [0]);
      expect(find.text('Event 0'), findsOneWidget);
      expect(find.text('Event 30'), findsNothing);

      // Scroll to the bottom repeatedly; each arrival extends the list.
      for (var i = 0; i < 15; i++) {
        await tester.drag(find.byType(ListView), const Offset(0, -700));
        await tester.pumpAndSettle();
      }

      // Pages 1 and 2 arrived (the 5-row page 2 was short), and nothing
      // beyond it was requested.
      expect(service.pagesRequested, [0, 1, 2]);
      expect(find.text('Event 44'), findsOneWidget);
      expect(find.byType(CircularProgressIndicator), findsNothing);
    },
  );

  testWidgets(
    'scrolling to the bottom shows a spinner while the next page loads, '
    'then the new rows',
    (tester) async {
      final service = _PagedCashEventService(45)
        ..holdLaterPages = Completer<void>();
      await tester.pumpWidget(_buildScreen(service));
      await tester.pumpAndSettle();
      expect(service.pagesRequested, [0]);

      // Stop at the end of page 0 — the request for page 1 goes out and
      // stays pending.
      await tester.dragUntilVisible(
        find.text('Event 19'),
        find.byType(ListView),
        const Offset(0, -300),
      );
      await tester.drag(find.byType(ListView), const Offset(0, -700));
      await tester.pump();
      await tester.pump();

      expect(service.pagesRequested, [0, 1]);
      expect(find.byType(CircularProgressIndicator), findsOneWidget);
      expect(find.text('Event 20'), findsNothing);

      // The page arrives: its rows are appended below.
      service.holdLaterPages!.complete();
      await tester.pumpAndSettle();
      await tester.drag(find.byType(ListView), const Offset(0, -300));
      await tester.pumpAndSettle();
      expect(find.text('Event 20'), findsOneWidget);
    },
  );

  testWidgets(
    'a screen tall enough to show a whole page keeps loading pages by '
    'itself — there is nothing to scroll to trigger the next one',
    (tester) async {
      tester.view.physicalSize = const Size(1000, 8000);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      final service = _PagedCashEventService(45);
      await tester.pumpWidget(_buildScreen(service));
      await tester.pumpAndSettle();

      expect(service.pagesRequested, [0, 1, 2]);
      expect(find.text('Event 44'), findsOneWidget);
      expect(find.byType(CircularProgressIndicator), findsNothing);
    },
  );

  testWidgets('a shift with no events shows the empty message, no spinner', (
    tester,
  ) async {
    final service = _PagedCashEventService(0);
    await tester.pumpWidget(_buildScreen(service));
    await tester.pumpAndSettle();

    expect(service.pagesRequested, [0]);
    expect(find.text('No cash events yet'), findsOneWidget);
    expect(find.byType(CircularProgressIndicator), findsNothing);
  });
}
