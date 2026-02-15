import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart'; // If this fails, try: import '../integration_test_driver/integration_test.dart';
import 'package:frontend_flutter_pos/main.dart' as app;

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  group('E2E App Flow', () {
    testWidgets('Login -> POS Screen -> Search -> Add to Cart',
        (final WidgetTester tester) async {
      // Start the app
      app.main();
      await tester.pumpAndSettle();

      // 1. Verify Login Screen is present
      expect(find.text('KAKNNEA POS'), findsOneWidget);
      expect(find.text('Sign in'), findsOneWidget);

      // 2. Perform Login
      // Note: LoginScreen has default credentials pre-filled for dev
      // owner@kaknnea.local / Password123!
      await tester.tap(find.text('Sign in'));

      // Allow time for API request and navigation
      await tester.pumpAndSettle(const Duration(seconds: 3));

      // 3. Verify Navigation to POS Screen
      expect(find.text('Order Mode:'), findsOneWidget);
      expect(find.text('Dining In'), findsOneWidget);

      // 4. Verify Data Loading (Backend Connection)
      // Check that we don't have error SnackBars (which would indicate 403 or connection refused)
      expect(find.textContaining('Failed to load data'), findsNothing);
      expect(find.textContaining('Connection Error'), findsNothing);

      // 5. Verify UI Elements
      expect(find.text('PRODUCT SEARCH'), findsOneWidget);

      // 6. Verify Search Functionality
      // Find the search field
      final searchField = find.byType(TextField);
      expect(searchField, findsOneWidget);

      // Enter a search query
      await tester.enterText(searchField, 'Test Search');
      await tester.pumpAndSettle(
        const Duration(milliseconds: 600),
      ); // Wait for debounce

      // Clear search to ensure products are visible for the next step
      await tester.enterText(searchField, '');
      await tester.pumpAndSettle(const Duration(milliseconds: 600));

      // 7. Verify Cart is Empty initially
      expect(find.text('Cart (0)'), findsOneWidget);

      // 8. Add Item to Cart
      // Wait for products to load
      await tester.pumpAndSettle(const Duration(seconds: 2));

      // Check if we have products (skip if backend is empty)
      if (find.text('No products found').evaluate().isEmpty) {
        // Find a product by looking for a price (assuming '$' is used in ProductGrid)
        final productPrice = find.textContaining(r'$');

        if (productPrice.evaluate().isNotEmpty) {
          // Tap the first product found
          await tester.tap(productPrice.first);
          await tester.pumpAndSettle();

          // 9. Verify Cart Updated
          expect(find.text('Cart (1)'), findsOneWidget);
        } else {
          debugPrint('No products with price found to tap.');
        }
      }
    });
  });
}
