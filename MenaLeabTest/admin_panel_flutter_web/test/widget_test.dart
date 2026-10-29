// The admin panel signs in as the web client (no device): `X-Client: web` and `clientType: web` reach the backend on every login, and
// the sign-in screen leads to the home page.
import 'dart:convert';
import 'dart:typed_data';

import 'package:admin_panel_flutter_web/core/api/web_client_interceptor.dart';
import 'package:admin_panel_flutter_web/core/auth/auth_service.dart';
import 'package:admin_panel_flutter_web/main.dart';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

/// Records every request as it would leave the browser, and answers with [status] + [body].
class _Backend implements HttpClientAdapter {
  _Backend(this.status, this.body);

  final int status;
  final Map<String, dynamic> body;
  final List<RequestOptions> requests = [];

  @override
  Future<ResponseBody> fetch(final RequestOptions options, final Stream<Uint8List>? requestStream, final Future<void>? cancelFuture) async {
    requests.add(options);
    return ResponseBody.fromString(jsonEncode(body), status, headers: {
      Headers.contentTypeHeader: [Headers.jsonContentType],
    });
  }

  @override
  void close({final bool force = false}) {}
}

// a token whose exp is far in the future (pos_core_commons isJwtExpired)
const _token = 'x.eyJleHAiOjk5OTk5OTk5OTk5fQ.y';
const _loginOk = {
  'token': _token,
  'user': {'id': 1, 'email': 'owner@k', 'fullName': 'Owner', 'roles': ['OWNER'], 'permissions': ['PERM_USERS_MANAGE']},
};

AuthService _auth(_Backend backend) => AuthService(dio: Dio(BaseOptions(baseUrl: 'http://api.test'))..httpClientAdapter = backend);

void main() {
  group('the web client identity', () {
    test('a login declares the web client by header and by payload, and sends no terminal id', () async {
      final backend = _Backend(200, _loginOk);
      final user = await _auth(backend).login(' owner@k ', 'pw');

      final login = backend.requests.single;
      expect(login.path, '/api/auth/login');
      expect(login.headers[WebClientIdentity.header], 'web');
      expect(WebClientIdentity.header, 'X-Client');
      expect(login.data, {'email': 'owner@k', 'password': 'pw', 'clientType': 'web'});
      expect((login.data as Map).containsKey('terminalId'), isFalse);
      expect(user.fullName, 'Owner');
      expect(user.can('USERS_MANAGE'), isTrue, reason: 'PERM_ prefix or not, the same permission');
    });

    test('after sign-in every call carries the web client header and the bearer token; after sign-out, no token', () async {
      final backend = _Backend(200, _loginOk);
      final auth = _auth(backend);
      await auth.login('owner@k', 'pw');
      expect(auth.currentUser?.email, 'owner@k');

      await auth.client.get<dynamic>('/api/auth/me');
      expect(backend.requests.last.headers['Authorization'], 'Bearer $_token');
      expect(backend.requests.last.headers[WebClientIdentity.header], 'web');

      auth.logout();
      expect(auth.currentUser, isNull);
      await auth.client.get<dynamic>('/api/auth/me');
      expect(backend.requests.last.headers.containsKey('Authorization'), isFalse);
    });

    test('a refused sign-in surfaces the server\'s message and code', () async {
      final backend = _Backend(400, {'code': WebClientIdentity.terminalIdRequired, 'message': 'This app must identify its device'});
      await expectLater(
        _auth(backend).login('owner@k', 'pw'),
        throwsA(isA<AuthException>()
            .having((e) => e.code, 'code', 'TERMINAL_ID_REQUIRED')
            .having((e) => e.statusCode, 'statusCode', 400)
            .having((e) => e.message, 'message', 'This app must identify its device')),
      );
    });
  });

  testWidgets('signing in leads to the home page, signing out back to the sign-in page', (tester) async {
    final backend = _Backend(200, _loginOk);
    await tester.pumpWidget(AdminPanelApp(auth: _auth(backend)));

    await tester.tap(find.byKey(const ValueKey('login-submit')));
    await tester.pump();
    expect(find.text('Required'), findsNWidgets(2));
    expect(backend.requests, isEmpty);

    await tester.enterText(find.byKey(const ValueKey('login-email')), 'owner@k');
    await tester.enterText(find.byKey(const ValueKey('login-password')), 'pw');
    await tester.tap(find.byKey(const ValueKey('login-submit')));
    await tester.pumpAndSettle();
    expect(find.text('Signed in as Owner'), findsOneWidget);

    await tester.tap(find.byKey(const ValueKey('sign-out')));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('login-submit')), findsOneWidget);
  });
}
