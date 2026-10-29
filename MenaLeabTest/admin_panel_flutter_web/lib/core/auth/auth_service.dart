import 'package:dio/dio.dart';
import 'package:pos_core_commons/pos_core_commons.dart';

import '../api/web_client_interceptor.dart';
import '../config/app_config.dart';

/// The signed-in user, as `POST /api/auth/login` returns it.
class AdminUser {
  const AdminUser({required this.id, required this.email, required this.fullName, required this.roles, required this.permissions});

  factory AdminUser.fromJson(final Map<String, dynamic> json) => AdminUser(
        id: (json['id'] as num).toInt(),
        email: json['email'] as String,
        fullName: (json['fullName'] as String?) ?? '',
        roles: ((json['roles'] as List<dynamic>?) ?? const []).cast<String>(),
        permissions: ((json['permissions'] as List<dynamic>?) ?? const []).cast<String>(),
      );

  final int id;
  final String email;
  final String fullName;
  final List<String> roles;
  final List<String> permissions;

  /// Does this user hold [permission] (with or without the `PERM_` prefix)? Only decides what the panel offers; the server decides.
  bool can(final String permission) => PermissionNames.holds(permissions, permission);
}

/// A sign-in the server refused, with its machine-readable reason when it sent one.
class AuthException implements Exception {
  const AuthException(this.message, {this.statusCode, this.code});

  final String message;
  final int? statusCode;
  final String? code;

  @override
  String toString() => message;
}

/// Signs the admin panel in and out.
///
/// The panel has no device, so it never sends a `terminalId`: it declares itself the web client instead (`X-Client: web` on every
/// request, see [WebClientInterceptor], and `clientType: web` in the login body), which is the backend's one exemption from the
/// "every staff sign-in is a device sign-in" rule.
///
/// The token is kept in memory only: a reload signs the user out. Whether a back-office session should survive a reload (and where a
/// browser should keep the token) is still to be decided.
class AuthService {
  AuthService({Dio? dio}) : _dio = dio ?? Dio(BaseOptions(baseUrl: AppConfig.apiBaseUrl)) {
    _dio.interceptors
      ..add(WebClientInterceptor())
      ..add(BearerTokenInterceptor(() => _token));
  }

  final Dio _dio;
  String? _token;
  AdminUser? _user;

  /// The client every admin API call goes through (it carries the web client header and the bearer token).
  Dio get client => _dio;

  /// The signed-in user, while the token has not expired.
  AdminUser? get currentUser => _token != null && !isJwtExpired(_token!) ? _user : null;

  Future<AdminUser> login(final String email, final String password) async {
    try {
      final Response<Map<String, dynamic>> response = await _dio.post<Map<String, dynamic>>(
        '/api/auth/login',
        data: {'email': email.trim(), 'password': password, 'clientType': WebClientIdentity.web},
      );
      final Map<String, dynamic> body = response.data ?? const {};
      _token = body['token'] as String?;
      _user = AdminUser.fromJson(body['user'] as Map<String, dynamic>);
      return _user!;
    } on DioException catch (e) {
      final Object? data = e.response?.data;
      final Map<dynamic, dynamic>? json = data is Map ? data : null;
      throw AuthException(
        (json?['message'] as String?) ?? e.message ?? 'Could not sign in',
        statusCode: e.response?.statusCode,
        code: json?['code']?.toString(),
      );
    }
  }

  void logout() {
    _token = null;
    _user = null;
  }
}
