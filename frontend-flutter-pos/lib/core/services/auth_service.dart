// Short-term: silence some non-critical analyzer rules in this core service
// to keep onboarding focused. Remove or tighten these ignores later.
// ignore_for_file: public_member_api_docs, unnecessary_final, always_specify_types,
//   directives_ordering, type_annotate_public_apis, omit_local_variable_types

import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../core/config/app_config.dart';
import '../../core/services/api_service.dart';
import '../models/auth_models.dart';

class AuthService {
  AuthService(this._apiService);
  final ApiService _apiService;

  Future<AuthResponse> login(
    final String email,
    final String password, {
    final String? terminalId,
  }) async {
    final request =
        LoginRequest(email: email, password: password, terminalId: terminalId);
    final response = await _apiService.post<Map<String, dynamic>>(
      '/api/auth/login',
      data: request.toJson(),
    );

    final authResponse = AuthResponse.fromJson(response);
    await _saveAuthData(authResponse);
    return authResponse;
  }

  Future<void> logout() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(AppConfig.authTokenKey);
    await prefs.remove(AppConfig.userKey);
  }

  Future<String?> getToken() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString(AppConfig.authTokenKey);
  }

  Future<User?> getCurrentUser() async {
    final prefs = await SharedPreferences.getInstance();
    final userJson = prefs.getString(AppConfig.userKey);
    if (userJson != null) {
      final userMap = json.decode(userJson) as Map<String, dynamic>;
      return User.fromJson(userMap);
    }
    return null;
  }

  Future<bool> isAuthenticated() async {
    final token = await getToken();
    final user = await getCurrentUser();
    return token != null && user != null;
  }

  Future<void> _saveAuthData(final AuthResponse authResponse) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(AppConfig.authTokenKey, authResponse.token);
    await prefs.setString(
      AppConfig.userKey,
      json.encode(authResponse.user.toJson()),
    );
  }
}

// Provider
final Provider<AuthService> authServiceProvider = Provider<AuthService>(
  (final Ref<AuthService> ref) => AuthService(apiService),
);
