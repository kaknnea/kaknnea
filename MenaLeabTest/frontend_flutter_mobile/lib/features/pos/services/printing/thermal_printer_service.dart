import 'dart:convert';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../../../core/utils/print_perf.dart';
import 'bluetooth_printer_transport.dart';
import 'escpos_receipt_builder.dart';
import 'network_printer_transport.dart';
import 'printer_permission.dart';
import 'printer_profile.dart';
import 'printer_transport.dart';
import 'receipt_view_model.dart';
import 'usb_printer_transport.dart';

const _printerConfigPrefKey = 'thermal_printer_config';

/// Ported from `frontend-flutter-pos/lib/features/pos/services/printing/
/// thermal_printer_service.dart` — COPY/ADAPT NEARLY EXACTLY, full file
/// (as of Day 15/16, which added the transport classes `_transportFor`
/// dispatches to).
///
/// Persists the selected printer transport/paper-size (Settings → Printers
/// — Day 19, not built yet) and drives an ESC/POS print job end-to-end:
/// connect the configured transport, build the receipt bytes (native text
/// or Khmer bitmap — see [EscPosReceiptBuilder]), write them, disconnect.
///
/// `printReceipts` (single-connection batch print for "Print All") was
/// added once `receipts_screen.dart` grew that action — see its doc
/// comment.
class ThermalPrinterService {
  /// [transportFactory] is only ever supplied by tests (a fake transport, so
  /// job ordering can be observed without a real printer) — production
  /// always resolves the transport from the saved [PrinterConfig].
  ThermalPrinterService({
    this.builder = const EscPosReceiptBuilder(),
    PrinterTransport Function(PrinterConfig config)? transportFactory,
  }) : _transportFactory = transportFactory;

  final EscPosReceiptBuilder builder;
  final PrinterTransport Function(PrinterConfig config)? _transportFactory;

  /// Serializes print jobs so two never overlap on the physical printer.
  /// A large Khmer raster job takes seconds to transmit and print; a second
  /// job started mid-stream (or while the first is still draining) can
  /// interleave bytes and garble the output. Every public print method runs
  /// its whole connect→write→disconnect cycle through this mutex.
  Future<void> _printQueue = Future.value();

  Future<T> _serialized<T>(Future<T> Function() action) {
    final run = _printQueue.then((_) => action());
    // Keep the queue alive even when a job fails — the error still propagates
    // to this job's caller.
    _printQueue = run.then((_) {}, onError: (_) {});
    return run;
  }

  Future<PrinterConfig> loadConfig() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_printerConfigPrefKey);
    if (raw == null) return PrinterConfig.defaultConfig;
    try {
      return PrinterConfig.fromJson(jsonDecode(raw) as Map<String, dynamic>);
    } catch (_) {
      return PrinterConfig.defaultConfig;
    }
  }

  Future<void> saveConfig(PrinterConfig config) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_printerConfigPrefKey, jsonEncode(config.toJson()));
  }

  PrinterTransport _transportFor(PrinterConfig config) {
    final factory = _transportFactory;
    if (factory != null) return factory(config);
    switch (config.transportType) {
      case PrinterTransportType.bluetooth:
        final address = config.bluetoothAddress;
        if (address == null || address.isEmpty) {
          throw StateError('No Bluetooth printer selected');
        }
        return BluetoothPrinterTransport(address);
      case PrinterTransportType.usb:
        return UsbPrinterTransport(
          vendorId: config.usbVendorId?.toString(),
          productId: config.usbProductId?.toString(),
        );
      case PrinterTransportType.network:
        final host = config.networkHost;
        if (host == null || host.isEmpty) {
          throw StateError('No printer IP address configured');
        }
        return NetworkPrinterTransport(host, port: config.networkPort);
      case PrinterTransportType.pdfDriver:
        throw StateError(
          'pdfDriver is handled by PrintService, not ThermalPrinterService',
        );
    }
  }

  /// Connects, prints [receipt] and disconnects. [context] is used only if
  /// the receipt needs bitmap rendering (Khmer content) — caller must check
  /// `mounted` before invoking this after any prior `await`.
  ///
  /// Requests the transport's runtime permission (see
  /// `printer_permission.dart`) before ever attempting to connect — the
  /// one piece of this pipeline with no `[OLD/SOURCE]` equivalent, since
  /// `frontend-flutter-pos` never gates `connect()` behind a permission
  /// check either.
  /// Serialized — see [_printQueue].
  Future<void> printReceipt(
    BuildContext context,
    ReceiptViewModel receipt,
    PrinterConfig config, {
    double scaleOffset = 0,
  }) {
    return _serialized(
      () => _printReceipt(context, receipt, config, scaleOffset),
    );
  }

  Future<void> _printReceipt(
    BuildContext context,
    ReceiptViewModel receipt,
    PrinterConfig config,
    double scaleOffset,
  ) async {
    if (!await ensurePrinterPermission(config.transportType)) {
      throw StateError(
        'Printer permission denied for ${config.transportType.name}',
      );
    }
    final transport = _transportFor(config);
    await timePrintStage('transportConnect', () => transport.connect());
    try {
      final bytes = await timePrintStage(
        'builderBuild',
        () => builder.build(context, receipt, config.paperSize,
            scaleOffset: scaleOffset),
      );
      await timePrintStage('transportWrite', () => transport.write(bytes));
    } finally {
      await timePrintStage(
        'transportDisconnect',
        () => transport.disconnect(),
      );
    }
  }

  /// Prints every receipt in [receipts] over a single connect/disconnect
  /// cycle instead of one per receipt — reconnecting per receipt (Bluetooth
  /// especially) is slow enough to make a large "Print All" batch
  /// impractical. Each receipt still gets its own feed+cut, exactly as
  /// [EscPosReceiptBuilder.build] already appends for a single receipt, so
  /// physical output is identical to calling [printReceipt] N times — only
  /// the connection overhead is batched, not the per-receipt formatting.
  ///
  /// Requests the transport's runtime permission once up front, same as
  /// [printReceipt] — no per-receipt permission re-check.
  ///
  /// [onProgress], if given, is called with (receipts printed so far, total)
  /// after each receipt is written. [context] must stay mounted for the
  /// whole call (used for Khmer bitmap rendering, same as [printReceipt]).
  /// Serialized — see [_printQueue].
  Future<void> printReceipts(
    BuildContext context,
    List<ReceiptViewModel> receipts,
    PrinterConfig config, {
    void Function(int done, int total)? onProgress,
    double scaleOffset = 0,
  }) {
    return _serialized(
      () => _printReceipts(context, receipts, config, onProgress, scaleOffset),
    );
  }

  Future<void> _printReceipts(
    BuildContext context,
    List<ReceiptViewModel> receipts,
    PrinterConfig config,
    void Function(int done, int total)? onProgress,
    double scaleOffset,
  ) async {
    if (!await ensurePrinterPermission(config.transportType)) {
      throw StateError(
        'Printer permission denied for ${config.transportType.name}',
      );
    }
    final transport = _transportFor(config);
    await timePrintStage('transportConnect', () => transport.connect());
    try {
      await timePrintStage('printReceiptsBatchTotal', () async {
        for (var i = 0; i < receipts.length; i++) {
          if (!context.mounted) return;
          final bytes = await timePrintStage(
            'builderBuild',
            () => builder.build(context, receipts[i], config.paperSize,
                scaleOffset: scaleOffset),
          );
          await timePrintStage('transportWrite', () => transport.write(bytes));
          onProgress?.call(i + 1, receipts.length);
        }
      });
    } finally {
      await timePrintStage(
        'transportDisconnect',
        () => transport.disconnect(),
      );
    }
  }

  /// Connects, writes pre-built raw ESC/POS [bytes] and disconnects — for
  /// jobs with no [ReceiptViewModel] behind them (e.g. a bare queue-number
  /// ticket; see `PrintService.printWaitingNumberTicket`), which don't go
  /// through [EscPosReceiptBuilder]'s receipt-specific layout.
  /// Serialized — see [_printQueue].
  Future<void> printRaw(List<int> bytes, PrinterConfig config) {
    return _serialized(() => _printRaw(bytes, config));
  }

  Future<void> _printRaw(List<int> bytes, PrinterConfig config) async {
    if (!await ensurePrinterPermission(config.transportType)) {
      throw StateError(
        'Printer permission denied for ${config.transportType.name}',
      );
    }
    final transport = _transportFor(config);
    await timePrintStage('transportConnect', () => transport.connect());
    try {
      await timePrintStage('transportWrite', () => transport.write(bytes));
    } finally {
      await timePrintStage(
        'transportDisconnect',
        () => transport.disconnect(),
      );
    }
  }
}

final thermalPrinterServiceProvider = Provider<ThermalPrinterService>((ref) {
  return ThermalPrinterService();
});

final printerConfigProvider = FutureProvider<PrinterConfig>((ref) async {
  return ref.read(thermalPrinterServiceProvider).loadConfig();
});
