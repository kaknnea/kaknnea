import 'package:flutter_test/flutter_test.dart';

import 'package:frontend_flutter_mobile/features/pos/services/printing/network_printer_transport.dart';

/// Guards the "second print garbled" fix (see [PrinterTransport.writePaced]):
/// a Khmer receipt is rasterized to a single ~100 KB+ `GS v 0` bitmap, and
/// writing that whole blob at once overflows a budget thermal printer's small
/// receive buffer → the printer desyncs mid-image and prints the tail (and the
/// next job) as garbled "error text". `writePaced` must split the stream into
/// printer-buffer-sized chunks and pause between them so the printer can
/// drain, while preserving the exact byte stream and order.
void main() {
  final transport = NetworkPrinterTransport('10.0.0.5');

  test('small byte stream is sent as a single chunk, unchanged', () async {
    final sent = <List<int>>[];
    const bytes = <int>[1, 2, 3, 4, 5];
    await transport.writePaced(bytes, (chunk) async {
      sent.add(chunk);
    });
    expect(sent, hasLength(1));
    expect(sent.single, bytes);
  });

  test(
    'large byte stream is split into chunks <= 4096 bytes, in order',
    () async {
      final sent = <List<int>>[];
      // ~3.5 raster rows at 80mm (72 bytes/row) — comfortably over one 4KB chunk.
      final bytes = List<int>.generate(12000, (i) => i % 256);
      await transport.writePaced(bytes, (chunk) async {
        sent.add(chunk);
      });

      expect(sent, isNotEmpty);
      for (final chunk in sent) {
        expect(chunk.length, lessThanOrEqualTo(4096));
      }
      // Every chunk except the last must be a full 4096 bytes.
      for (var i = 0; i < sent.length - 1; i++) {
        expect(sent[i].length, 4096);
      }
      // Concatenation must reproduce the exact original byte stream.
      final joined = <int>[];
      for (final chunk in sent) {
        joined.addAll(chunk);
      }
      expect(joined, bytes);
    },
  );

  test('empty byte stream is a no-op', () async {
    final sent = <List<int>>[];
    await transport.writePaced(const <int>[], (chunk) async {
      sent.add(chunk);
    });
    expect(sent, isEmpty);
  });
}
