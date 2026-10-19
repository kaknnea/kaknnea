import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:frontend_flutter_pos/core/models/auth_models.dart';
import 'package:frontend_flutter_pos/core/providers/auth_provider.dart';
import 'package:frontend_flutter_pos/core/providers/company_provider.dart';
import 'package:frontend_flutter_pos/core/utils/permissions.dart';
import 'package:frontend_flutter_pos/features/pos/screens/_pos_drawer.dart';
import 'package:frontend_flutter_pos/features/pos/screens/drawer_permissions.dart';
import 'package:frontend_flutter_pos/l10n/generated/app_localizations_en.dart';

import 'fixtures/role_permissions.dart';
import 'test_l10n_helper.dart';

final _l10n = AppLocalizationsEn();

User _user(String role, [List<String>? permissions]) => User(
      id: 1,
      email: '${role.toLowerCase()}@kaknnea.local',
      fullName: role,
      roles: [role],
      permissions: permissions ?? kRolePermissions[role],
    );

Future<void> _openDrawer(WidgetTester tester, User? user) async {
  tester.view.physicalSize = const Size(1200, 2400);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(ProviderScope(
    overrides: [
      companyProfileProvider.overrideWith((ref) async => {}),
      currentUserProvider.overrideWithValue(user),
    ],
    child: MaterialApp(
      locale: const Locale('en'),
      localizationsDelegates: testLocalizationsDelegates,
      supportedLocales: testSupportedLocales,
      home: Scaffold(
        appBar: AppBar(title: const Text('POS')),
        drawer: const PosDrawer(),
        body: const SizedBox(),
      ),
    ),
  ));
  await tester.pumpAndSettle();
  tester.firstState<ScaffoldState>(find.byType(Scaffold)).openDrawer();
  await tester.pumpAndSettle();
}

/// Opens the drawer group [id] (the drawer remembers expanded groups between tests, so look before tapping).
Future<void> _expand(WidgetTester tester, String id) async {
  final tile = find.byKey(PageStorageKey<String>('$id-expansion-menu'));
  expect(tile, findsOneWidget, reason: 'menu $id is not in the drawer');
  final tiles = find.descendant(of: tile, matching: find.byType(ListTile));
  if (tiles.evaluate().length <= 1) {
    await tester.tap(tiles.first);
    await tester.pumpAndSettle();
  }
}

/// The 12 drawer menus, as the signed-in user sees them.
Map<String, bool> _menus(WidgetTester tester) {
  bool shown(String t) => find.descendant(of: find.byType(Drawer), matching: find.text(t)).evaluate().isNotEmpty;
  return {
    'Register': shown(_l10n.posDrawerRegister),
    'Held Tickets': shown(_l10n.posDrawerHeldTickets),
    'Inventory Management': shown(_l10n.posDrawerInventoryManagement),
    'Receipts': shown(_l10n.navReceipts),
    'Reports': shown(_l10n.navReports),
    'Items': shown(_l10n.navItems),
    'Employees': shown(_l10n.posDrawerEmployees),
    'Customers': shown(_l10n.navCustomers),
    'Tables': shown(_l10n.navTables),
    'Reservations': shown(_l10n.navReservations),
    'Shifts': shown(_l10n.navShifts),
    'Settings': shown(_l10n.navSettings),
  };
}

Map<String, bool> _only(Iterable<String> visible) => {
      for (final m in [
        'Register', 'Held Tickets', 'Inventory Management', 'Receipts', 'Reports', 'Items',
        'Employees', 'Customers', 'Tables', 'Reservations', 'Shifts', 'Settings',
      ])
        m: visible.contains(m),
    };

void main() {
  group('Permissions helper', () {
    test('matches names with or without the PERM_ prefix and never looks at roles', () {
      final u = User(id: 1, email: 'a@b', fullName: 'A', roles: const ['OWNER'], permissions: const ['PERM_POS_SALE', 'VOID_SALE']);
      expect(Permissions.has(u, 'POS_SALE'), isTrue);
      expect(Permissions.has(u, 'PERM_VOID_SALE'), isTrue);
      expect(Permissions.has(u, 'REPORTS_VIEW'), isFalse);
      expect(Permissions.has(const User(id: 1, email: 'a@b', fullName: 'A', roles: ['OWNER']), 'POS_SALE'), isFalse,
          reason: 'OWNER as a role name gives nothing: the server sends the OWNER every permission');
      expect(Permissions.has(null, 'POS_SALE'), isFalse);
      expect(Permissions.hasAny(u, ['REPORTS_VIEW', 'VOID_SALE']), isTrue);
    });
  });

  group('the 12 drawer menus by role (permissions as the server seeds them)', () {
    testWidgets('CASHIER', (tester) async {
      await _openDrawer(tester, _user('CASHIER'));
      expect(_menus(tester), _only(['Register', 'Held Tickets', 'Receipts', 'Customers', 'Reservations', 'Shifts']));
    });

    testWidgets('MANAGER sees every menu except Settings', (tester) async {
      await _openDrawer(tester, _user('MANAGER'));
      expect(_menus(tester), _only([
        'Register', 'Held Tickets', 'Inventory Management', 'Receipts', 'Reports', 'Items', 'Employees',
        'Customers', 'Tables', 'Reservations', 'Shifts',
      ]));
    });

    testWidgets('ACCOUNTANT: reports, employees, customers, and the valuation entry of Inventory', (tester) async {
      await _openDrawer(tester, _user('ACCOUNTANT'));
      expect(_menus(tester), _only(['Inventory Management', 'Reports', 'Employees', 'Customers']));
    });

    testWidgets('SYSTEM_ADMIN: only the administration menus (Employees holds users and roles, and Settings)', (tester) async {
      await _openDrawer(tester, _user('SYSTEM_ADMIN'));
      expect(_menus(tester), _only(['Employees', 'Settings']));
    });

    testWidgets('OWNER sees all 12', (tester) async {
      await _openDrawer(tester, _user('OWNER'));
      expect(_menus(tester).values.every((v) => v), isTrue, reason: _menus(tester).toString());
    });

    testWidgets('signed out: no menu at all (only Logout)', (tester) async {
      await _openDrawer(tester, null);
      expect(_menus(tester).values.any((v) => v), isFalse);
    });

    testWidgets('a role with edited permissions gets exactly those menus', (tester) async {
      await _openDrawer(tester, _user('CASHIER', ['SETTINGS_MANAGE', 'POS_SALE']));
      expect(_menus(tester), _only(['Register', 'Held Tickets', 'Receipts', 'Settings']));
    });
  });

  group('sub-items inside a menu follow permissions too', () {
    testWidgets('MANAGER: Employees shows the list but not user accounts, roles or permissions', (tester) async {
      await _openDrawer(tester, _user('MANAGER'));
      await _expand(tester, 'employees');
      expect(find.text(_l10n.posDrawerEmployeesList), findsOneWidget);
      expect(find.text(_l10n.posDrawerUserAccount), findsNothing);
      expect(find.text(_l10n.posDrawerRole), findsNothing);
      expect(find.text(_l10n.posDrawerPermission), findsNothing);
    });

    testWidgets('SYSTEM_ADMIN: Employees shows user accounts, roles and permissions but not the employee list', (tester) async {
      await _openDrawer(tester, _user('SYSTEM_ADMIN'));
      await _expand(tester, 'employees');
      expect(find.text(_l10n.posDrawerUserAccount), findsOneWidget);
      expect(find.text(_l10n.posDrawerRole), findsOneWidget);
      expect(find.text(_l10n.posDrawerPermission), findsOneWidget);
      expect(find.text(_l10n.posDrawerEmployeesList), findsNothing);
    });

    testWidgets('ACCOUNTANT: Reports shows income and expenses; profit/COGS need COST_VIEW, which an accountant holds', (tester) async {
      await _openDrawer(tester, _user('ACCOUNTANT'));
      await _expand(tester, 'reports');
      expect(find.text(_l10n.reportsProfitLossTitle), findsOneWidget);
      expect(find.text(_l10n.reportsIncomeTitle), findsOneWidget);
      expect(find.text(_l10n.financeExpensesTitle), findsOneWidget);
    });

    testWidgets('REPORTS_VIEW without COST_VIEW hides profit, COGS and purchase cost', (tester) async {
      await _openDrawer(tester, _user('X', ['REPORTS_VIEW', 'EXPENSE_VIEW']));
      await _expand(tester, 'reports');
      expect(find.text(_l10n.reportsIncomeTitle), findsOneWidget);
      expect(find.text(_l10n.reportsProfitLossTitle), findsNothing);
      expect(find.text(_l10n.reportsCogsTitle), findsNothing);
      expect(find.text(_l10n.reportsPurchaseCostTitle), findsNothing);
    });

    testWidgets('Receipts: the order audit log needs ORDER_AUDIT_VIEW', (tester) async {
      await _openDrawer(tester, _user('CASHIER'));
      // a cashier's Receipts group holds only the receipts entry
      await _expand(tester, 'receipts');
      expect(find.text(_l10n.posDrawerOrderAuditLog), findsNothing);
    });
  });

  test('every drawer route has a permission mapping (a new page must be mapped on purpose)', () {
    expect(DrawerPermissions.route.keys, containsAll(['pos', 'open-tickets', 'receipts', 'settings', 'shifts', 'accessRole']));
    expect(DrawerPermissions.canOpen(_user('CASHIER'), 'not-a-route'), isFalse);
  });
}
