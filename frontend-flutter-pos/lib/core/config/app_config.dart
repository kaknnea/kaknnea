import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

// ignore: avoid_classes_with_only_static_members
class AppConfig {
  // ── Dev flags ────────────────────────────────────────────────────────────
  // In debug builds all API-backed services are enabled automatically so you
  // can develop against a running backend without manually flipping flags.
  // In release builds everything defaults to false for safety.

  /// When true the held-ticket queue is synced with the backend.
  static bool enableHeldTicketSync = kDebugMode;

  /// When true the cart is persisted on the backend instead of locally.
  /// Useful for end‑to‑end testing and multi‑device workflows.
  /// NOTE: Disabled by default — cart syncs to backend at sale-finalization time.
  static bool useApiCartService = false;

  /// When true table operations go to the backend instead of using local
  /// sample data.
  static bool useApiTableService = kDebugMode;

  // Queue key for offline held order operations
  // ignore: public_member_api_docs
  static const String heldOrderOpsQueueKey = 'held_order_ops_queue';

  // Device ID (for offline queue tracking)
  // ignore: public_member_api_docs
  static const String defaultDeviceId = 'DEVICE-1';
  // App Info
  // ignore: public_member_api_docs
  static const String appName = 'Kaknnea POS';

  /// Key for storing held orders in SharedPreferences
  static const String heldOrdersKey = 'held_orders';
  // API Configuration
  // Note: Repositories typically append '/api/...', so we use the root here to avoid '/api/api/...'
  // ignore: public_member_api_docs
  static String get baseUrl {
    // ignore: always_put_control_body_on_new_line
    if (kIsWeb) return 'http://localhost:8081';
    if (defaultTargetPlatform == TargetPlatform.android) {
      return 'http://10.0.2.2:8081'; // Android Emulator host access
    }
    return 'http://localhost:8081'; // iOS Simulator / Desktop
  }

  // ignore: public_member_api_docs
  static String get apiBaseUrl => baseUrl; // Alias used by ApiService

  // Storage Keys
  // ignore: public_member_api_docs
  static const String authTokenKey = 'auth_token';
  // ignore: public_member_api_docs
  static const String userKey = 'user_data';
  // ignore: public_member_api_docs
  static const String cartKey = 'cart_items';

  // UI Constants
  static const double defaultPadding = 16;
  static const double defaultBorderRadius = 8;

  // Branding Colors (Loyverse-inspired)
  static const Color primaryColor = Color(0xFF4CAF50); // Loyverse Green
  static const Color secondaryColor = Color(0xFF2196F3); // Blue accent
  static const Color errorColor = Color(0xFFE53935); // Red-600
  static const Color successColor = Color(0xFF43A047); // Green-600
  static const Color warningColor = Color(0xFFFFA000); // Amber

  // Default IDs
  static const int defaultStoreId = 1;
  static const String defaultTerminalId = 'T1';

  /// Key for storing selected table number in preferences
  static const String selectedTableKey = 'selected_table';

  // Initialization
  static Future<void> initialize() async {}
}
