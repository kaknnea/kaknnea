// Covers the manager/admin "release a stuck IN_PROGRESS ticket" UI on
// HeldTicketsScreen: the section must only ever appear for a manager/admin
// (never an ordinary cashier — see held_tickets_screen.dart's
// `_canReleaseStuckTickets`), must confirm before doing anything
// irreversible-feeling, and must refresh the list on success. Ported from
// `frontend-flutter-pos/test/open_ticket_page_release_test.dart`, adapted to
// this screen's own pump-helper style (see held_tickets_combine_mode_test.dart).
//
// Only an IN_PROGRESS ticket is ever seeded here — that a HOLD ticket never
// gets a Release action falls straight out of
// HeldTicketNotifier.loadHeldTickets' tickets/inProgressTickets partitioning,
// already covered at the provider level in held_ticket_release_test.dart, so
// this file stays focused on role-gating and the confirm/success/failure UI.

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:frontend_flutter_mobile/core/models/auth_models.dart';
import 'package:frontend_flutter_mobile/core/providers/auth_provider.dart';
import 'package:frontend_flutter_mobile/core/services/api_service.dart';
import 'package:frontend_flutter_mobile/features/pos/models/cart_models.dart';
import 'package:frontend_flutter_mobile/features/pos/models/dining_session_models.dart';
import 'package:frontend_flutter_mobile/features/pos/screens/held_tickets_screen.dart';
import 'package:frontend_flutter_mobile/features/pos/services/cart_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/dining_session_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/held_ticket_service.dart';

import 'test_l10n_helper.dart';

class _FakeCartService extends CartService {
  @override
  Future<List<CartItem>> getCartItems() async => [];
  @override
  Future<void> saveCartItems(List<CartItem> items) async {}
  @override
  Future<void> clearCart() async {}
  @override
  Future<void> removeCartItem(String id) async {}
}

/// No open dining sessions — this screen's stuck-ticket section doesn't
/// depend on table grouping, so nothing here is ever actually reached.
class _NoSessions extends DiningSessionService {
  _NoSessions() : super(ApiService());
  @override
  Future<List<DiningSession>> listOpen() async => const [];
  @override
  Future<DiningSession> getById(int id) => throw UnimplementedError();
  @override
  Future<DiningSession?> getActive(int tableId) async => null;
  @override
  Future<SessionBillReceipt> payOpenBill(
    int sessionId,
    List<Map<String, dynamic>> payments, {
    int? redeemedRewardId,
    int? customerId,
  }) => throw UnimplementedError();
  @override
  Future<SessionCreditReceipt> creditOpenBill(
    int sessionId, {
    required int customerId,
    String? dueDate,
    String? expiresAt,
    String? notes,
  }) => throw UnimplementedError();
  @override
  Future<CombinedBillReceipt> payCombined(
    List<int> sessionIds,
    List<Map<String, dynamic>> payments, {
    int? customerId,
    int? redeemedRewardId,
  }) => throw UnimplementedError();
  @override
  Future<CombinedBillCreditReceipt> creditCombined(
    List<int> sessionIds, {
    required int customerId,
    String? dueDate,
    String? expiresAt,
    String? notes,
  }) => throw UnimplementedError();
  @override
  Future<int> sendToKitchen(int sessionId) async => 0;
}

/// Serves a single ticket stuck `in_progress` and records every release
/// attempt. [shouldFail] simulates a backend/network error.
class _FixtureHeldTicketService extends HeldTicketService {
  _FixtureHeldTicketService({this.shouldFail = false})
    : super(ApiService(), _FakeCartService());

  final bool shouldFail;
  final List<String> releaseCalls = <String>[];
  bool released = false;

  @override
  Future<List<Map<String, dynamic>>> fetchHeldTickets() async => [
    {
      'id': 200,
      'status': released ? 'HOLD' : 'in_progress',
      'cart': <dynamic>[],
    },
  ];

  @override
  Future<Map<String, dynamic>?> holdTicket({
    required Map<String, dynamic> ticketData,
  }) async => null;

  @override
  Future<bool> releaseTicket({required String ticketId}) async => true;

  @override
  Future<Map<String, dynamic>?> releaseInProgressTicket({
    required String ticketId,
    String? reason,
  }) async {
    releaseCalls.add(ticketId);
    if (shouldFail) {
      throw Exception('simulated release failure');
    }
    released = true;
    return {'id': int.parse(ticketId), 'status': 'HOLD'};
  }
}

const _manager = User(
  id: 1,
  email: 'manager@kaknnea.local',
  fullName: 'Manager User',
  roles: <String>['MANAGER'],
);

const _cashier = User(
  id: 2,
  email: 'cashier@kaknnea.local',
  fullName: 'Cashier User',
  roles: <String>['CASHIER'],
);

Future<void> _pump(
  WidgetTester tester, {
  required HeldTicketService heldTicketService,
  required User user,
}) async {
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        heldTicketServiceProvider.overrideWithValue(heldTicketService),
        diningSessionServiceProvider.overrideWithValue(_NoSessions()),
        cartServiceProvider.overrideWithValue(_FakeCartService()),
        currentUserProvider.overrideWithValue(user),
      ],
      child: const MaterialApp(
        locale: Locale('en'),
        localizationsDelegates: testLocalizationsDelegates,
        supportedLocales: testSupportedLocales,
        home: HeldTicketsScreen(),
      ),
    ),
  );
  await tester.pumpAndSettle();
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    SharedPreferences.setMockInitialValues(<String, Object>{});
  });

  testWidgets(
    'the Release action appears for a stuck IN_PROGRESS ticket, to a manager',
    (tester) async {
      await _pump(
        tester,
        heldTicketService: _FixtureHeldTicketService(),
        user: _manager,
      );

      expect(find.text('Release'), findsOneWidget);
      expect(find.text('Stuck tickets (in progress)'), findsOneWidget);
    },
  );

  testWidgets('a cashier never sees the stuck-tickets section at all', (
    tester,
  ) async {
    await _pump(
      tester,
      heldTicketService: _FixtureHeldTicketService(),
      user: _cashier,
    );

    expect(find.text('Release'), findsNothing);
    expect(find.text('Stuck tickets (in progress)'), findsNothing);
  });

  testWidgets('Cancel on the confirmation dialog releases nothing', (
    tester,
  ) async {
    final service = _FixtureHeldTicketService();
    await _pump(tester, heldTicketService: service, user: _manager);

    await tester.tap(find.text('Release'));
    await tester.pumpAndSettle();

    expect(find.text('Release Ticket?'), findsOneWidget);
    expect(
      find.text('This will make the ticket available again as an open ticket.'),
      findsOneWidget,
    );

    await tester.tap(find.text('Cancel'));
    await tester.pumpAndSettle();

    expect(service.releaseCalls, isEmpty);
    // Ticket is still stuck — the section and its Release action remain.
    expect(find.text('Release'), findsOneWidget);
  });

  testWidgets(
    'confirming release calls the service and refreshes the list, removing '
    'the ticket from the stuck section',
    (tester) async {
      final service = _FixtureHeldTicketService();
      await _pump(tester, heldTicketService: service, user: _manager);

      await tester.tap(find.text('Release'));
      await tester.pumpAndSettle();

      // The dialog's own confirm button, not the tile's — both are labelled
      // "Release", so scope the tap to the dialog.
      await tester.tap(
        find.descendant(
          of: find.byType(AlertDialog),
          matching: find.text('Release'),
        ),
      );
      await tester.pumpAndSettle();

      expect(service.releaseCalls, <String>['200']);
      // loadHeldTickets() re-ran as part of the release: ticket #200 now
      // reports HOLD, so the stuck section (and its Release button) is gone.
      expect(find.text('Release'), findsNothing);
      expect(find.text('Stuck tickets (in progress)'), findsNothing);
      expect(
        find.text("Ticket released — it's available again"),
        findsOneWidget,
      );
    },
  );

  testWidgets(
    'a backend failure shows an error and leaves the stuck ticket exactly '
    'where it was',
    (tester) async {
      final service = _FixtureHeldTicketService(shouldFail: true);
      await _pump(tester, heldTicketService: service, user: _manager);

      await tester.tap(find.text('Release'));
      await tester.pumpAndSettle();
      await tester.tap(
        find.descendant(
          of: find.byType(AlertDialog),
          matching: find.text('Release'),
        ),
      );
      await tester.pumpAndSettle();

      expect(service.releaseCalls, <String>['200']);
      expect(find.textContaining('Failed to release ticket'), findsOneWidget);
      // Still stuck — a failed release must not silently remove it from view.
      expect(find.text('Release'), findsOneWidget);
      expect(find.text('Stuck tickets (in progress)'), findsOneWidget);
    },
  );
}
