import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

class AppConfig {
  // App Info
  static const String appName = 'Kaknnea POS';

  // API Configuration
  // Note: Repositories typically append '/api/...', so we use the root here to avoid '/api/api/...'
  static String get baseUrl {
    if (kIsWeb) return 'http://localhost:8080';
    if (defaultTargetPlatform == TargetPlatform.android) {
      return 'http://10.0.2.2:8080'; // Android Emulator host access
    }
    return 'http://localhost:8080'; // iOS Simulator / Desktop
  }

  static String get apiBaseUrl => baseUrl; // Alias used by ApiService

  // Storage Keys
  static const String authTokenKey = 'auth_token';
  static const String userKey = 'user_data';
  static const String cartKey = 'cart_items';

  // UI Constants
  static const double defaultPadding = 16;
  static const double defaultBorderRadius = 12;

  // Branding Colors
  static const Color primaryColor = Color(0xFF0F766E); // Teal-700
  static const Color secondaryColor = Color(0xFF14B8A6); // Teal-500
  static const Color errorColor = Color(0xFFEF4444); // Red-500
  static const Color successColor = Color(0xFF10B981); // Emerald-500
  static const Color warningColor = Color(0xFFF59E0B); // Amber-500

  // Initialization
  static Future<void> initialize() async {}
}
