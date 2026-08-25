/// Ported from `frontend-flutter-pos/lib/features/pos/services/printing/
/// printer_transport.dart` — COPY/ADAPT NEARLY EXACTLY, full file.
///
/// A physical connection to a thermal printer capable of accepting raw
/// ESC/POS bytes. Implementations: [BluetoothPrinterTransport],
/// [UsbPrinterTransport], [NetworkPrinterTransport].
abstract class PrinterTransport {
  Future<void> connect();
  Future<void> write(List<int> bytes);
  Future<void> disconnect();

  /// Whether [connect] has succeeded and [disconnect] hasn't been called.
  bool get isConnected;

  /// Sends [bytes] to the printer in small, paced chunks via [send].
  ///
  /// Thermal printers — especially budget models — have small receive
  /// buffers (often 4-64 KB) with no end-to-end flow control. A Khmer
  /// receipt is rasterized to a single ~100 KB+ `GS v 0` bitmap; writing
  /// that whole blob at once overflows the buffer, the printer's raster
  /// state machine desyncs mid-image (the tail of the receipt — the footer
  /// — prints as garbled "error text"), and the printer is left in a broken
  /// state so the NEXT job prints garbage too. Splitting the stream into
  /// printer-buffer-sized chunks with a small pause between each lets the
  /// printer drain and keeps it in sync. [send] writes exactly one chunk and
  /// waits for it to be flushed/handed off (it must NOT chunk itself).
  Future<void> writePaced(
    List<int> bytes,
    Future<void> Function(List<int> chunk) send,
  ) async {
    const chunkSize = 4096;
    const pause = Duration(milliseconds: 50);
    for (var i = 0; i < bytes.length; i += chunkSize) {
      final end = (i + chunkSize < bytes.length) ? i + chunkSize : bytes.length;
      await send(bytes.sublist(i, end));
      if (end < bytes.length) {
        await Future<void>.delayed(pause);
      }
    }
  }

  /// Lets the printer drain its receive buffer before the transport tears
  /// the connection down. Closing immediately after the final write can
  /// drop the tail of a large job, and some printers only accept a new
  /// connection once the previous one has fully drained — a second print
  /// started too soon then garbles.
  Future<void> drain() =>
      Future<void>.delayed(const Duration(milliseconds: 500));
}
