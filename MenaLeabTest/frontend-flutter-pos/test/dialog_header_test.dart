import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:frontend_flutter_pos/core/config/pos_theme.dart';
import 'package:frontend_flutter_pos/core/widgets/dialog_header.dart';

void main() {
  testWidgets('the header paints the main colour with white title text',
      (tester) async {
    var closed = false;
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: Center(
          child: AlertDialog(
            clipBehavior: Clip.antiAlias,
            titlePadding: EdgeInsets.zero,
            title: DialogHeader(
              icon: Icons.history,
              title: 'Held Tickets',
              onClose: () => closed = true,
            ),
            content: const Text('body'),
          ),
        ),
      ),
    ));

    final box = tester.widget<Container>(find
        .descendant(
            of: find.byType(DialogHeader), matching: find.byType(Container))
        .first);
    expect(box.color, PosTheme.primaryGreen);
    final text = tester.widget<Text>(find.text('Held Tickets'));
    expect(text.style?.color, Colors.white);
    expect(find.byIcon(Icons.history), findsOneWidget);

    await tester.tap(find.byIcon(Icons.close));
    expect(closed, isTrue);
  });
}
