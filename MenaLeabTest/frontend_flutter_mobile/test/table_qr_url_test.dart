import 'package:flutter_test/flutter_test.dart';

import 'package:frontend_flutter_mobile/features/pos/utils/table_qr_url.dart';

void main() {
  group('TableQrUrl.build', () {
    test('joins base URL and token with exactly one slash', () {
      expect(
        TableQrUrl.build('https://menu.example.com', 'abc123'),
        'https://menu.example.com/table/abc123',
      );
    });

    test('strips a trailing slash on the base URL to avoid a double slash', () {
      expect(
        TableQrUrl.build('https://menu.example.com/', 'abc123'),
        'https://menu.example.com/table/abc123',
      );
    });

    test('trims surrounding whitespace on the base URL', () {
      expect(
        TableQrUrl.build('  https://menu.example.com  ', 'abc123'),
        'https://menu.example.com/table/abc123',
      );
    });

    test('returns null when the base URL is null', () {
      expect(TableQrUrl.build(null, 'abc123'), isNull);
    });

    test('returns null when the base URL is empty or blank', () {
      expect(TableQrUrl.build('', 'abc123'), isNull);
      expect(TableQrUrl.build('   ', 'abc123'), isNull);
    });
  });
}
