import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:frontend_flutter_customer_screen/main.dart';

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  testWidgets('App boots to the connect screen', (WidgetTester tester) async {
    await tester.pumpWidget(const ProviderScope(child: CustomerDisplayApp()));
    // pumpAndSettle lets the async saved-values load finish so the connect
    // form (not the loading spinner) is on screen. The title appears in
    // both the AppBar and the body heading, hence findsWidgets.
    await tester.pumpAndSettle();

    expect(find.text('Connect to Register'), findsWidgets);
  });
}
