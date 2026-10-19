import 'fixtures/role_permissions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:frontend_flutter_pos/core/models/auth_models.dart';
import 'package:frontend_flutter_pos/core/models/register_option.dart';
import 'package:frontend_flutter_pos/core/providers/auth_provider.dart';
import 'package:frontend_flutter_pos/core/services/api_service.dart';
import 'package:frontend_flutter_pos/core/services/store_admin_service.dart';
import 'package:frontend_flutter_pos/features/pos/screens/stores_registers_screen.dart';
import 'package:frontend_flutter_pos/l10n/generated/app_localizations.dart';

/// Settings -> Stores & Registers: lists stores with their registers, creates/edits both, switches a register on or
/// off, shows the server's refusal, and offers nothing to a cashier.
class _FakeAdmin extends StoreAdminService {
  _FakeAdmin() : super(ApiService());

  final List<StoreRecord> stores = [const StoreRecord(id: 1, name: 'Main Store', address: 'Phnom Penh', phone: '012')];
  final List<Map<String, dynamic>> registers = [
    {'id': 1, 'storeId': 1, 'storeName': 'Main Store', 'code': 'REG1', 'name': 'Front', 'active': true, 'inUse': false},
  ];
  final List<String> calls = [];
  Object? failNextWith;
  int _next = 10;

  void _maybeFail() {
    final f = failNextWith;
    if (f != null) {
      failNextWith = null;
      throw f;
    }
  }

  @override
  Future<List<StoreRecord>> listStores() async => List.of(stores);

  @override
  Future<List<RegisterOption>> listRegisters() async => registers.map(RegisterOption.fromJson).toList();

  @override
  Future<StoreRecord> createStore({required String name, String? address, String? phone}) async {
    calls.add('createStore $name|${address ?? ''}|${phone ?? ''}');
    _maybeFail();
    final s = StoreRecord(id: _next++, name: name, address: address, phone: phone);
    stores.add(s);
    return s;
  }

  @override
  Future<StoreRecord> updateStore(int id, {required String name, String? address, String? phone}) async {
    calls.add('updateStore $id $name');
    _maybeFail();
    final i = stores.indexWhere((s) => s.id == id);
    stores[i] = StoreRecord(id: id, name: name, address: address, phone: phone);
    return stores[i];
  }

  @override
  Future<RegisterOption> createRegister({required int storeId, required String code, required String name}) async {
    calls.add('createRegister $storeId $code $name');
    _maybeFail();
    final r = {'id': _next++, 'storeId': storeId, 'storeName': 'Main Store', 'code': code, 'name': name, 'active': true, 'inUse': false};
    registers.add(r);
    return RegisterOption.fromJson(r);
  }

  @override
  Future<RegisterOption> updateRegister(int id, {String? name, bool? active}) async {
    calls.add('updateRegister $id name=$name active=$active');
    _maybeFail();
    final r = registers.firstWhere((x) => x['id'] == id);
    if (name != null) r['name'] = name;
    if (active != null) r['active'] = active;
    return RegisterOption.fromJson(r);
  }
}

User _user(List<String> roles) => User(id: 1, email: 'u@k', fullName: 'U', roles: roles, permissions: roles.contains('ADMIN') ? const ['STORE_MANAGE', 'SHIFT_MANAGE'] : permissionsForRoles(roles));

Finder _k(String key) => find.byKey(ValueKey(key));

Future<void> _pump(WidgetTester tester, _FakeAdmin fake, User user) async {
  tester.view.physicalSize = const Size(900, 1600);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(ProviderScope(
    overrides: [
      storeAdminServiceProvider.overrideWithValue(fake),
      currentUserProvider.overrideWithValue(user),
    ],
    child: MaterialApp(
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      home: const StoresRegistersScreen(),
    ),
  ));
  await tester.pumpAndSettle();
}

Future<void> _fill(WidgetTester tester, String key, String text) async {
  await tester.enterText(_k('stores-form-$key'), text);
}

void main() {
  testWidgets('an owner sees each store with its registers', (tester) async {
    await _pump(tester, _FakeAdmin(), _user(['OWNER']));
    expect(find.text('Main Store'), findsOneWidget);
    expect(find.text('Phnom Penh · 012'), findsOneWidget);
    expect(find.textContaining('REG1'), findsOneWidget);
    expect(_k('stores-add-store'), findsOneWidget);
  });

  testWidgets('a manager can manage registers but is not offered store creation or store editing', (tester) async {
    await _pump(tester, _FakeAdmin(), _user(['MANAGER']));
    expect(_k('stores-add-store'), findsNothing);
    expect(_k('store-edit-1'), findsNothing);
    expect(_k('store-add-register-1'), findsOneWidget);
    expect(_k('register-active-1'), findsOneWidget);
  });

  testWidgets('an admin is offered store creation', (tester) async {
    await _pump(tester, _FakeAdmin(), _user(['ADMIN']));
    expect(_k('stores-add-store'), findsOneWidget);
    expect(_k('store-edit-1'), findsOneWidget);
  });

  testWidgets('a cashier is offered nothing and nothing is requested', (tester) async {
    final fake = _FakeAdmin();
    await _pump(tester, fake, _user(['CASHIER']));
    expect(_k('stores-not-allowed'), findsOneWidget);
    expect(_k('stores-add-store'), findsNothing);
    expect(fake.calls, isEmpty);
  });

  testWidgets('adding a store sends its name, address and phone and shows it', (tester) async {
    final fake = _FakeAdmin();
    await _pump(tester, fake, _user(['OWNER']));
    await tester.tap(_k('stores-add-store'));
    await tester.pumpAndSettle();
    await _fill(tester, 'name', 'Branch 2');
    await _fill(tester, 'address', 'Siem Reap');
    await tester.tap(_k('stores-form-save'));
    await tester.pumpAndSettle();
    expect(fake.calls, ['createStore Branch 2|Siem Reap|']);
    expect(find.text('Branch 2'), findsOneWidget);
  });

  testWidgets('a store needs a name: nothing is sent without one', (tester) async {
    final fake = _FakeAdmin();
    await _pump(tester, fake, _user(['OWNER']));
    await tester.tap(_k('stores-add-store'));
    await tester.pumpAndSettle();
    await tester.tap(_k('stores-form-save'));
    await tester.pumpAndSettle();
    expect(find.text('Required'), findsOneWidget);
    expect(fake.calls, isEmpty);
  });

  testWidgets('adding a register creates it in that store with code and name', (tester) async {
    final fake = _FakeAdmin();
    await _pump(tester, fake, _user(['MANAGER']));
    await tester.tap(_k('store-add-register-1'));
    await tester.pumpAndSettle();
    await _fill(tester, 'code', 'REG2');
    await _fill(tester, 'name', 'Bar');
    await tester.tap(_k('stores-form-save'));
    await tester.pumpAndSettle();
    expect(fake.calls, ['createRegister 1 REG2 Bar']);
    expect(find.textContaining('REG2'), findsOneWidget);
  });

  testWidgets('switching a register off sends only the active flag', (tester) async {
    final fake = _FakeAdmin();
    await _pump(tester, fake, _user(['OWNER']));
    await tester.tap(_k('register-active-1'));
    await tester.pumpAndSettle();
    expect(fake.calls, ['updateRegister 1 name=null active=false']);
    expect(tester.widget<Switch>(_k('register-active-1')).value, isFalse);
  });

  testWidgets('renaming a register sends only the name', (tester) async {
    final fake = _FakeAdmin();
    await _pump(tester, fake, _user(['OWNER']));
    await tester.tap(_k('register-edit-1'));
    await tester.pumpAndSettle();
    await _fill(tester, 'name', 'Front counter');
    await tester.tap(_k('stores-form-save'));
    await tester.pumpAndSettle();
    expect(fake.calls, ['updateRegister 1 name=Front counter active=null']);
  });

  testWidgets('a 403 shows the permission message, and any other refusal shows the server reason', (tester) async {
    final fake = _FakeAdmin();
    await _pump(tester, fake, _user(['OWNER']));

    fake.failNextWith = ApiException('Access forbidden', statusCode: 403);
    await tester.tap(_k('stores-add-store'));
    await tester.pumpAndSettle();
    await _fill(tester, 'name', 'X');
    await tester.tap(_k('stores-form-save'));
    await tester.pumpAndSettle();
    expect(find.text('You do not have permission to do this.'), findsOneWidget);
    expect(find.text('X'), findsNothing, reason: 'a refused store is not shown');

    await tester.pump(const Duration(seconds: 5));
    fake.failNextWith = ApiException("Register code 'REG1' already exists in this store", statusCode: 400);
    await tester.tap(_k('store-add-register-1'));
    await tester.pumpAndSettle();
    await _fill(tester, 'code', 'REG1');
    await _fill(tester, 'name', 'Dup');
    await tester.tap(_k('stores-form-save'));
    await tester.pumpAndSettle();
    expect(find.textContaining("already exists in this store"), findsOneWidget);
  });
}
