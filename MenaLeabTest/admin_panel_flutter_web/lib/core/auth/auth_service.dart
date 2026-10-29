import 'package:dio/dio.dart';
import 'package:pos_core_commons/pos_core_commons.dart';

import '../api/web_client_interceptor.dart';
import '../config/app_config.dart';
import 'session_store.dart';

/// The signed-in user: `POST /api/auth/login`, kept up to date by `GET /api/auth/me`.
class AdminUser {
  const AdminUser({
    required this.id,
    required this.email,
    required this.fullName,
    required this.roles,
    required this.permissions,
    this.allStoresAccess = false,
  });

  factory AdminUser.fromJson(final Map<String, dynamic> json) => AdminUser(
        id: (json['id'] as num).toInt(),
        email: json['email'] as String,
        fullName: (json['fullName'] as String?) ?? '',
        roles: ((json['roles'] as List<dynamic>?) ?? const []).cast<String>(),
        permissions: ((json['permissions'] as List<dynamic>?) ?? const []).cast<String>(),
        allStoresAccess: json['allStoresAccess'] == true,
      );

  final int id;
  final String email;
  final String fullName;
  final List<String> roles;
  final List<String> permissions;

  /// Top management: the server lets this user use every store (`allStoresAccess` of `GET /api/auth/me`, SYSTEM_GLOBAL_ACCESS). Only they
  /// get the store switcher and the Global Dashboard; everyone else reads their own store.
  final bool allStoresAccess;

  String get displayName => fullName.isEmpty ? email : fullName;

  /// Does this user hold [permission] (with or without the `PERM_` prefix)? Only decides what the panel offers; the server decides.
  bool can(final String permission) => PermissionNames.holds(permissions, permission);

  /// Does this user hold any of [any]?
  bool canAny(final Iterable<String> any) => PermissionNames.holdsAny(permissions, any);

  Map<String, dynamic> toJson() => {
        'id': id,
        'email': email,
        'fullName': fullName,
        'roles': roles,
        'permissions': permissions,
        'allStoresAccess': allStoresAccess,
      };
}

/// A request the server refused, with its machine-readable reason when it sent one.
class AuthException implements Exception {
  const AuthException(this.message, {this.statusCode, this.code});

  factory AuthException.from(final DioException e, final String fallback) {
    final Object? data = e.response?.data;
    final Map<dynamic, dynamic>? json = data is Map ? data : null;
    return AuthException(
      (json?['message'] as String?) ?? e.message ?? fallback,
      statusCode: e.response?.statusCode,
      code: json?['code']?.toString(),
    );
  }

  final String message;
  final int? statusCode;
  final String? code;

  @override
  String toString() => message;
}

/// Signs the admin panel in and out, and keeps the session across page reloads.
///
/// The panel has no device, so it never sends a `terminalId`: it declares itself the web client instead (`X-Client: web` on every
/// request, see [WebClientInterceptor], and `clientType: web` in the login body), which is the backend's one exemption from the
/// "every staff sign-in is a device sign-in" rule.
///
/// The token and the user are saved in [SessionStore] (localStorage on the web) and read back by [restore] when the panel starts, so a
/// reload keeps the user signed in until the token expires or the server answers 401.
class AuthService {
  AuthService({Dio? dio, SessionStore? store})
      : _dio = dio ?? Dio(BaseOptions(baseUrl: AppConfig.apiBaseUrl)),
        _store = store ?? SharedPrefsSessionStore() {
    _dio.interceptors
      ..add(WebClientInterceptor())
      ..add(BearerTokenInterceptor(() => _token))
      ..add(InterceptorsWrapper(onError: (e, handler) {
        // the session was revoked or has expired on the server: sign out (a wrong password at login is not a session ending)
        if (e.response?.statusCode == 401 && _token != null && e.requestOptions.path != loginPath) {
          onUnauthorized?.call();
        }
        handler.next(e);
      }));
  }

  static const String loginPath = '/api/auth/login';

  final Dio _dio;
  final SessionStore _store;
  String? _token;
  AdminUser? _user;

  /// Called when the server answers 401 to a signed-in request (the session provider signs out).
  void Function()? onUnauthorized;

  /// The client every admin API call goes through (it carries the web client header and the bearer token).
  Dio get client => _dio;

  /// The signed-in user, while the token has not expired.
  AdminUser? get currentUser => _token != null && !isJwtExpired(_token!) ? _user : null;

  /// The session saved by an earlier visit, or null (none, unreadable, or its token has expired - then it is forgotten).
  Future<AdminUser?> restore() async {
    final SavedSession? saved = await _store.read();
    if (saved == null) return null;
    if (isJwtExpired(saved.token)) {
      await _store.clear();
      return null;
    }
    try {
      _token = saved.token;
      _user = AdminUser.fromJson(saved.user);
      return _user;
    } catch (_) {
      await logout();
      return null;
    }
  }

  Future<AdminUser> login(final String email, final String password) async {
    try {
      final Response<Map<String, dynamic>> response = await _dio.post<Map<String, dynamic>>(
        loginPath,
        data: {'email': email.trim(), 'password': password, 'clientType': WebClientIdentity.web},
      );
      final Map<String, dynamic> body = response.data ?? const {};
      _token = body['token'] as String?;
      _user = AdminUser.fromJson(body['user'] as Map<String, dynamic>);
    } on DioException catch (e) {
      throw AuthException.from(e, 'Could not sign in');
    }
    // the login answer has no store scope: `/me` says whether this user may see every store
    try {
      await refreshMe();
    } on AuthException {
      await _save();
    }
    return _user!;
  }

  /// `GET /api/auth/me`: the user's current permissions and store scope (a role edited since sign-in takes effect without a new one).
  Future<AdminUser> refreshMe() async {
    try {
      final Response<Map<String, dynamic>> response = await _dio.get<Map<String, dynamic>>('/api/auth/me');
      final Map<String, dynamic> me = response.data ?? const {};
      final AdminUser? old = _user;
      _user = AdminUser.fromJson({
        ...?old?.toJson(),
        ...me,
        // the POS's order: `permissions`, else `effectivePermissions` (equal today; the latter is for a future per-store role)
        'permissions': me['permissions'] ?? me['effectivePermissions'] ?? old?.permissions ?? const <String>[],
      });
      await _save();
      return _user!;
    } on DioException catch (e) {
      throw AuthException.from(e, 'Could not refresh the session');
    }
  }

  Future<void> logout() async {
    _token = null;
    _user = null;
    await _store.clear();
  }

  Future<void> _save() async {
    final String? token = _token;
    final AdminUser? user = _user;
    if (token != null && user != null) await _store.write(SavedSession(token, user.toJson()));
  }
}
