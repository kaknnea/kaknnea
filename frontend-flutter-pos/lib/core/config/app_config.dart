import 'package:flutter/material.dart';

class AppConfig {
  static const String appName = 'KAKNNEA POS';
  static const String version = '1.0.0';

  // API Configuration
  static const String baseUrl = 'http://localhost:8080';
  static const String apiBaseUrl = '$baseUrl/api';

  // Storage keys
  static const String authTokenKey = 'auth_token';
  static const String userKey = 'user_data';
  static const String cartKey = 'cart_items';
  static const String settingsKey = 'app_settings';

  // Database
  static const String dbName = 'kaknnea_pos.db';
  static const int dbVersion = 1;

  // Cache settings
  static const Duration cacheExpiry = Duration(hours: 24);
  static const Duration syncInterval = Duration(minutes: 15);

  // UI Constants
  static const double defaultPadding = 16.0;
  static const double defaultBorderRadius = 8.0;
  static const double defaultElevation = 4.0;

  // Colors
  static const Color primaryColor = Color(0xFF1976D2);
  static const Color secondaryColor = Color(0xFFDC004E);
  static const Color successColor = Color(0xFF4CAF50);
  static const Color warningColor = Color(0xFFFF9800);
  static const Color errorColor = Color(0xFFF44336);

  static Future<void> initialize() async {
    // Initialize any app-wide configurations here
    WidgetsFlutterBinding.ensureInitialized();
  }
}