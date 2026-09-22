// Ported from `frontend-flutter-pos/test/employee_filter_sort_test.dart` —
// same two features, for this app's own Employee List screen: an
// Active/Inactive status filter (server-side) and a salary sort chip that
// cycles none -> ascending -> descending -> none on each tap.
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:frontend_flutter_mobile/core/services/api_service.dart';
import 'package:frontend_flutter_mobile/core/widgets/pos_filter_chip.dart';
import 'package:frontend_flutter_mobile/features/access_management/screens/mobile_employee_management_screen.dart';
import 'package:frontend_flutter_mobile/features/pos/models/employee_model.dart';
import 'package:frontend_flutter_mobile/features/pos/services/employee_service.dart';

import 'test_l10n_helper.dart';

EmployeeResponse _employee(int id, String name, double salary, String status) =>
    EmployeeResponse(
      id: id,
      fullName: name,
      baseSalary: salary,
      payType: 'MONTHLY',
      status: status,
    );

class _RecordingEmployeeService extends EmployeeService {
  _RecordingEmployeeService(this.all) : super(ApiService());

  final List<EmployeeResponse> all;

  /// Every `status` value the screen has asked for, in order — including
  /// `null` for "All". Guards against a screen action (refresh/create/
  /// edit) that calls `load()` without re-passing the current filter,
  /// which would silently drop it from the next request even though the
  /// chip still shows selected.
  final List<String?> statusCalls = [];

  @override
  Future<List<EmployeeResponse>> listEmployees({
    String? query,
    String? status,
    String? department,
  }) async {
    statusCalls.add(status);
    if (status == null) return all;
    return all.where((e) => e.status == status).toList();
  }

  @override
  Future<EmployeeResponse> createEmployee(EmployeeRequest request) =>
      throw UnimplementedError();

  @override
  Future<EmployeeResponse> updateEmployee(int id, EmployeeRequest request) =>
      throw UnimplementedError();

  @override
  Future<void> deleteEmployee(int id) async {}
}

void main() {
  Widget buildScreen(_RecordingEmployeeService service) => ProviderScope(
    overrides: [employeeServiceProvider.overrideWithValue(service)],
    child: MaterialApp(
      localizationsDelegates: testLocalizationsDelegates,
      supportedLocales: testSupportedLocales,
      home: const MobileEmployeeManagementScreen(),
    ),
  );

  testWidgets(
    'tapping Active in the status chip row asks the server for ACTIVE, and '
    'a later refresh keeps asking for it (not silently dropped)',
    (tester) async {
      final active = _employee(1, 'Ann', 1000, 'ACTIVE');
      final inactive = _employee(2, 'Bo', 2000, 'INACTIVE');
      final service = _RecordingEmployeeService([active, inactive]);

      await tester.pumpWidget(buildScreen(service));
      await tester.pumpAndSettle();

      expect(find.text('Ann'), findsOneWidget);
      expect(find.text('Bo'), findsOneWidget);

      await tester.tap(find.widgetWithText(PosFilterChip, 'Active'));
      await tester.pumpAndSettle();

      expect(find.text('Ann'), findsOneWidget);
      expect(find.text('Bo'), findsNothing);
      expect(service.statusCalls.last, 'ACTIVE');

      // Pull to refresh — the filter must still be sent, not reset to all.
      await tester.fling(
        find.byType(RefreshIndicator),
        const Offset(0, 300),
        1000,
      );
      await tester.pumpAndSettle();

      expect(service.statusCalls.last, 'ACTIVE');
      expect(find.text('Bo'), findsNothing);
    },
  );

  testWidgets(
    'the salary sort chip cycles none -> ascending -> descending -> none, '
    'reordering the list each time',
    (tester) async {
      final service = _RecordingEmployeeService([
        _employee(1, 'Low', 500, 'ACTIVE'),
        _employee(2, 'High', 5000, 'ACTIVE'),
        _employee(3, 'Mid', 2000, 'ACTIVE'),
      ]);

      await tester.pumpWidget(buildScreen(service));
      await tester.pumpAndSettle();

      List<String> namesInOrder() => tester
          .widgetList<Text>(find.textContaining(RegExp(r'^(Low|High|Mid)$')))
          .map((t) => t.data!)
          .toList();

      expect(namesInOrder(), ['Low', 'High', 'Mid']); // loaded order

      await tester.tap(find.widgetWithText(PosFilterChip, 'Salary'));
      await tester.pumpAndSettle();
      expect(namesInOrder(), ['Low', 'Mid', 'High']); // ascending
      expect(find.widgetWithText(PosFilterChip, 'Salary ▲'), findsOneWidget);

      await tester.tap(find.widgetWithText(PosFilterChip, 'Salary ▲'));
      await tester.pumpAndSettle();
      expect(namesInOrder(), ['High', 'Mid', 'Low']); // descending
      expect(find.widgetWithText(PosFilterChip, 'Salary ▼'), findsOneWidget);

      await tester.tap(find.widgetWithText(PosFilterChip, 'Salary ▼'));
      await tester.pumpAndSettle();
      expect(namesInOrder(), ['Low', 'High', 'Mid']); // back to loaded order
      expect(find.widgetWithText(PosFilterChip, 'Salary'), findsOneWidget);
    },
  );
}
