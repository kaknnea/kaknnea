import 'fixtures/role_permissions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:frontend_flutter_pos/core/models/auth_models.dart';
import 'package:frontend_flutter_pos/core/models/device_register_context.dart';
import 'package:frontend_flutter_pos/core/providers/auth_provider.dart';
import 'package:frontend_flutter_pos/core/services/api_service.dart';
import 'package:frontend_flutter_pos/core/providers/device_register_provider.dart';
import 'package:frontend_flutter_pos/core/services/device_register_service.dart';
import 'package:frontend_flutter_pos/core/utils/shift_access.dart';
import 'package:frontend_flutter_pos/features/pos/models/cash_event_model.dart';
import 'package:frontend_flutter_pos/features/pos/models/shift_model.dart';
import 'package:frontend_flutter_pos/features/pos/screens/shift_screen.dart';
import 'package:frontend_flutter_pos/features/pos/services/cash_event_service.dart';
import 'package:frontend_flutter_pos/features/pos/services/shift_service.dart';

import 'test_l10n_helper.dart';

/// Phase 2C: close with a counted amount, the server's variance preview, the pending-approval lock, and the
/// manager's approve / recount decisions.

class _FakeShifts extends ShiftService {
  _FakeShifts({this.active, List<Shift>? pending}) : pending = pending ?? [], super(ApiService());

  Shift? active;
  List<Shift> pending;
  final List<String> calls = [];
  Map<String, dynamic>? previewAnswer;
  Object? decideError;

  @override
  Future<Shift?> getCurrentShift() async => active != null && active!.isOpen ? active : null;

  @override
  Future<Shift?> getActiveShift() async => active;

  @override
  Future<Shift> openShift(double openingCash) => throw UnimplementedError();

  @override
  Future<Map<String, dynamic>> getClosePrecheck(int shiftId) async => const {'blockers': []};

  @override
  Future<Map<String, dynamic>> previewClose(int shiftId, double closingCash) async {
    calls.add('preview $closingCash');
    return previewAnswer ??
        {'expectedCash': 150.0, 'closingCash': closingCash, 'variance': closingCash - 150, 'varianceThreshold': 10.0, 'requiresApproval': (closingCash - 150).abs() > 10};
  }

  @override
  Future<Shift> closeShift(int shiftId, double closingCash) async {
    calls.add('close $closingCash');
    final pendingResult = (closingCash - 150).abs() > 10;
    final result = _shift(status: pendingResult ? 'PENDING_APPROVAL' : 'CLOSED', closing: closingCash, expected: 150, variance: closingCash - 150);
    active = pendingResult ? result : null;
    return result;
  }

  @override
  Future<List<Shift>> getShiftHistory() async => const [];

  @override
  Future<List<Shift>> getPendingApproval() async => List.of(pending);

  @override
  Future<Shift> approveShift(int shiftId, {required String managerEmail, required String password, String? note}) async {
    calls.add('approve $shiftId $managerEmail $password ${note ?? ''}');
    if (decideError != null) throw decideError!;
    pending.removeWhere((s) => s.id == shiftId);
    return _shift(status: 'CLOSED');
  }

  @override
  Future<Shift> rejectShift(int shiftId, {required String managerEmail, required String password, required String reason}) async {
    calls.add('reject $shiftId $managerEmail $password $reason');
    if (decideError != null) throw decideError!;
    pending.removeWhere((s) => s.id == shiftId);
    return _shift(status: 'OPEN');
  }
}

Shift _shift({
  int id = 7,
  String status = 'OPEN',
  double? closing,
  double? expected = 150,
  double? variance,
  String opener = 'Cashier One',
  String? closer,
  String register = 'POS-01',
}) =>
    Shift(
      id: id,
      status: status,
      startTime: DateTime(2026, 10, 6, 9),
      openingFloat: 100,
      closingCash: closing,
      expectedCash: expected,
      variance: variance,
      closedAt: status == 'PENDING_APPROVAL' ? null : null,
      openedByName: opener,
      closedByName: closer ?? (closing != null ? opener : null),
      registerCode: register,
    );

class _NoEvents extends CashEventService {
  @override
  Future<List<CashEvent>> fetchByShift(int shiftId) async => [];
  @override
  Future<CashEvent> createForShift({required int shiftId, required CashEventType type, required double amount, String? reason}) =>
      throw UnimplementedError();
}

class _Devices extends DeviceRegisterService {
  _Devices() : super(ApiService());
  @override
  Future<DeviceRegisterContext> fetchCurrent() async => const DeviceRegisterContext(deviceKnown: true, deviceBound: true, registerId: 1, registerCode: 'POS-01', registerName: 'Front');
}

User _user(List<String> roles, {String name = 'Cashier One', String email = 'c@k', List<String>? permissions}) =>
    User(id: 1, email: email, fullName: name, roles: roles, permissions: permissions ?? permissionsForRoles(roles));

Future<void> _pump(WidgetTester tester, _FakeShifts shifts, User user) async {
  tester.view.physicalSize = const Size(900, 1600);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(ProviderScope(
    overrides: [
      shiftServiceProvider.overrideWithValue(shifts),
      cashEventServiceProvider.overrideWithValue(_NoEvents()),
      deviceRegisterServiceProvider.overrideWithValue(_Devices()),
      currentUserProvider.overrideWithValue(user),
    ],
    child: const MaterialApp(
      localizationsDelegates: testLocalizationsDelegates,
      supportedLocales: testSupportedLocales,
      home: ShiftScreen(),
    ),
  ));
  await tester.pumpAndSettle();
}

Finder _k(String key) => find.byKey(ValueKey(key));

Future<void> _enterCount(WidgetTester tester, String value) async {
  await tester.enterText(_k('close-shift-count'), value);
  await tester.pump(const Duration(milliseconds: 400)); // the preview debounce
  await tester.pumpAndSettle();
}

void main() {
  group('closing with a counted amount', () {
    testWidgets('the count starts empty, Close stays disabled, and the figures shown come from the server', (tester) async {
      final fake = _FakeShifts(active: _shift())
        ..previewAnswer = {'expectedCash': 150.0, 'closingCash': 170.0, 'variance': 99.0, 'varianceThreshold': 10.0, 'requiresApproval': true};
      await _pump(tester, fake, _user(['CASHIER']));
      await tester.tap(find.widgetWithText(ElevatedButton, 'Close Shift'));
      await tester.pumpAndSettle();

      expect(tester.widget<TextField>(_k('close-shift-count')).controller!.text, isEmpty); // no silent default
      expect(tester.widget<ElevatedButton>(_k('close-shift-submit')).onPressed, isNull);
      expect(_k('close-shift-hint'), findsOneWidget);

      await _enterCount(tester, '170');
      // 99 is deliberately NOT 170 - 150: the screen shows the server's variance, it does no money arithmetic
      expect(find.textContaining('99'), findsWidgets);
      expect(find.textContaining('150'), findsWidgets); // expected
      expect(_k('close-shift-needs-approval'), findsOneWidget);
      expect(fake.calls, contains('preview 170.0'));
      expect(fake.calls.where((c) => c.startsWith('close')), isEmpty); // a preview closes nothing
    });

    testWidgets('within the limit: CLOSED, and a clear message', (tester) async {
      final fake = _FakeShifts(active: _shift());
      await _pump(tester, fake, _user(['CASHIER']));
      await tester.tap(find.widgetWithText(ElevatedButton, 'Close Shift'));
      await tester.pumpAndSettle();
      await _enterCount(tester, '155');
      expect(_k('close-shift-within-limit'), findsOneWidget);
      await tester.tap(_k('close-shift-submit'));
      await tester.pumpAndSettle();

      expect(fake.calls, contains('close 155.0'));
      expect(find.text('Shift closed'), findsOneWidget);
      expect(find.text('No open shift'), findsOneWidget);
      expect(_k('pending-shift-card'), findsNothing);
    });

    testWidgets('above the limit: PENDING APPROVAL - a locked register, not a normal shift', (tester) async {
      final fake = _FakeShifts(active: _shift());
      await _pump(tester, fake, _user(['CASHIER']));
      await tester.tap(find.widgetWithText(ElevatedButton, 'Close Shift'));
      await tester.pumpAndSettle();
      await _enterCount(tester, '170');
      await tester.tap(_k('close-shift-submit'));
      await tester.pumpAndSettle();

      expect(fake.calls, contains('close 170.0'));
      expect(_k('pending-shift-card'), findsOneWidget);
      expect(find.text('Pending Manager Approval'), findsOneWidget);
      expect(find.textContaining('locked'), findsWidgets);
      expect(find.text('Cash In'), findsNothing); // no normal cashier operation
      expect(find.widgetWithText(ElevatedButton, 'Close Shift'), findsNothing);
      expect(find.widgetWithText(ElevatedButton, 'Open Shift'), findsNothing); // and no second shift offered
      expect(find.textContaining('Sent for manager approval'), findsOneWidget);
    });
  });

  group('what the POS shows', () {
    testWidgets('an active shift: register, cashier, opening cash, expected cash and status', (tester) async {
      await _pump(tester, _FakeShifts(active: _shift()), _user(['CASHIER']));
      expect(find.text('Register: POS-01'), findsOneWidget);
      expect(find.text('Cashier: Cashier One'), findsOneWidget);
      expect(find.text('Status: Open'), findsOneWidget);
      expect(find.textContaining('Expected'), findsWidgets);
    });

    testWidgets('after a restart a pending shift is still shown as pending (not "no shift")', (tester) async {
      await _pump(tester, _FakeShifts(active: _shift(status: 'PENDING_APPROVAL', closing: 170, variance: 20)), _user(['CASHIER']));
      expect(_k('pending-shift-card'), findsOneWidget);
      expect(find.text('No open shift'), findsNothing);
    });

    testWidgets("another cashier's pending shift on this register is shown as a lock", (tester) async {
      await _pump(tester, _FakeShifts(active: _shift(status: 'PENDING_APPROVAL', closing: 170, variance: 20, opener: 'Mary')), _user(['CASHIER']));
      expect(find.textContaining('Mary'), findsWidgets);
      expect(find.textContaining('waiting for manager approval'), findsOneWidget);
    });

    testWidgets('no shift: the register is named and Open Shift is offered', (tester) async {
      await _pump(tester, _FakeShifts(), _user(['CASHIER']));
      expect(find.text('Register: POS-01'), findsOneWidget);
      expect(find.text('No open shift'), findsOneWidget);
      expect(find.widgetWithText(ElevatedButton, 'Open Shift'), findsOneWidget);
    });
  });

  group('manager decisions', () {
    List<Shift> pending() => [_shift(id: 41, status: 'PENDING_APPROVAL', closing: 170, variance: 20, opener: 'Mary', register: 'POS-02')];

    test('who is offered the approval list', () {
      expect(ShiftAccess.canDecideShifts(_user(['MANAGER'])), isTrue);
      expect(ShiftAccess.canDecideShifts(_user(['OWNER'])), isTrue);
      expect(ShiftAccess.canDecideShifts(_user(['CUSTOM'], permissions: ['SHIFT_MANAGE'])), isTrue); // any role that holds the permission
      expect(ShiftAccess.canDecideShifts(_user(['CASHIER'], permissions: ['SHIFT_MANAGE'])), isTrue);
      expect(ShiftAccess.canDecideShifts(_user(['CASHIER'], permissions: ['POS_SALE'])), isFalse);
      expect(ShiftAccess.canDecideShifts(null), isFalse);
    });

    testWidgets('a cashier never sees the approval list', (tester) async {
      await _pump(tester, _FakeShifts(pending: pending()), _user(['CASHIER']));
      expect(_k('pending-approvals'), findsNothing);
      expect(_k('approve-41'), findsNothing);
    });

    testWidgets('a manager sees cashier, register and the three figures, and approves with their password', (tester) async {
      final fake = _FakeShifts(pending: pending());
      await _pump(tester, fake, _user(['MANAGER'], name: 'Boss', email: 'manager@k'));
      expect(_k('pending-approvals'), findsOneWidget);
      expect(find.text('Shift #41 · Mary · POS-02'), findsOneWidget);
      expect(find.textContaining('Counted'), findsWidgets);

      await tester.tap(_k('approve-41'));
      await tester.pumpAndSettle();
      expect(tester.widget<TextField>(_k('decision-email')).controller!.text, 'manager@k'); // a manager confirms as themself
      expect(tester.widget<FilledButton>(_k('decision-confirm')).onPressed, isNull); // password required
      await tester.enterText(_k('decision-password'), 'secret');
      await tester.pumpAndSettle();
      await tester.tap(_k('decision-confirm'));
      await tester.pumpAndSettle();

      expect(fake.calls.single, 'approve 41 manager@k secret ');
      expect(find.text('Shift approved and closed'), findsOneWidget);
      expect(_k('pending-shift-41'), findsNothing); // gone from the list
    });

    testWidgets('a recount needs a reason, then reopens the shift', (tester) async {
      final fake = _FakeShifts(pending: pending());
      await _pump(tester, fake, _user(['OWNER'], email: 'owner@k'));
      await tester.tap(_k('reject-41'));
      await tester.pumpAndSettle();
      await tester.enterText(_k('decision-password'), 'pw');
      await tester.pumpAndSettle();
      expect(tester.widget<FilledButton>(_k('decision-confirm')).onPressed, isNull); // no reason yet
      await tester.enterText(_k('decision-text'), 'Count the coins again');
      await tester.pumpAndSettle();
      await tester.tap(_k('decision-confirm'));
      await tester.pumpAndSettle();
      expect(fake.calls.single, 'reject 41 owner@k pw Count the coins again');
      expect(find.text('Shift reopened for a recount'), findsOneWidget);
    });

    testWidgets('a refusal (wrong credentials / already decided) is shown and the list is re-read', (tester) async {
      final fake = _FakeShifts(pending: pending())..decideError = ApiException('Invalid credentials', statusCode: 400);
      await _pump(tester, fake, _user(['MANAGER'], email: 'manager@k'));
      await tester.tap(_k('approve-41'));
      await tester.pumpAndSettle();
      await tester.enterText(_k('decision-password'), 'wrong');
      await tester.pumpAndSettle();
      await tester.tap(_k('decision-confirm'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Invalid credentials'), findsOneWidget);
      expect(_k('pending-shift-41'), findsOneWidget); // still waiting
      expect(fake.calls, hasLength(1)); // no automatic retry
    });

    testWidgets('cancelling a decision sends nothing', (tester) async {
      final fake = _FakeShifts(pending: pending());
      await _pump(tester, fake, _user(['MANAGER']));
      await tester.tap(_k('approve-41'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Cancel'));
      await tester.pumpAndSettle();
      expect(fake.calls, isEmpty);
    });
  });
}
