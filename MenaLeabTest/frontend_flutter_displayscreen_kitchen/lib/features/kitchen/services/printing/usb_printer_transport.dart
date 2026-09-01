import 'package:flutter_pos_printer_platform_image_3/flutter_pos_printer_platform_image_3.dart';

import 'printer_transport.dart';

/// Sends raw ESC/POS bytes over USB — used for desk-mounted / larger
/// receipt printers wired directly to a kitchen terminal (Android and
/// Windows).
///
/// Ported verbatim from `frontend-flutter-pos`'s `usb_printer_transport.dart`
/// — including its CONFIRMED BROKEN status on Android 13+ (API 33+) with the
/// pinned plugin version (`flutter_pos_printer_platform_image_3: ^1.2.4`):
/// the plugin's own `USBPrinterService.kt` calls `Context.registerReceiver()`
/// without the `RECEIVER_EXPORTED`/`RECEIVER_NOT_EXPORTED` flag Android 13+
/// requires, so every method call this class makes will fail at runtime on
/// any Android 13+ device until the plugin is fixed upstream or patched.
/// Bluetooth/Network remain the reliable transports on Android; USB is fine
/// on desktop (Windows/Linux).
class UsbPrinterTransport extends PrinterTransport {
  UsbPrinterTransport({this.vendorId, this.productId, this.name});

  final String? vendorId;
  final String? productId;
  final String? name;

  bool _connected = false;

  @override
  bool get isConnected => _connected;

  @override
  Future<void> connect() async {
    _connected = await PrinterManager.instance.connect(
      type: PrinterType.usb,
      model: UsbPrinterInput(
        name: name,
        vendorId: vendorId,
        productId: productId,
      ),
    );
    if (!_connected) {
      throw StateError('Could not connect to USB printer');
    }
  }

  @override
  Future<void> write(List<int> bytes) async {
    if (!_connected) {
      throw StateError('USB printer is not connected');
    }
    await writePaced(bytes, (chunk) async {
      final ok = await PrinterManager.instance
          .send(type: PrinterType.usb, bytes: chunk);
      if (!ok) {
        throw StateError('Failed to write to USB printer');
      }
    });
  }

  @override
  Future<void> disconnect() async {
    if (!_connected) return;
    await drain();
    await PrinterManager.instance.disconnect(type: PrinterType.usb);
    _connected = false;
  }

  /// Discovers connected USB printers (Android / Windows only).
  static Stream<PrinterDevice> discover() =>
      PrinterManager.instance.discovery(type: PrinterType.usb);
}
