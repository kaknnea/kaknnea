import 'dart:ffi';
import 'dart:io' show Platform;
import 'dart:typed_data';

import 'package:ffi/ffi.dart';
import 'package:win32/win32.dart';

import 'printer_transport.dart';

/// Writes [data] to the Windows printer [printerName] as a RAW print job.
typedef RawSpoolFn = Future<void> Function(
    String printerName, Uint8List data, String docName);

/// Sends raw ESC/POS bytes to a printer installed in Windows, through the
/// print spooler's `RAW` datatype.
///
/// Why this exists: printing a receipt as a PDF hands the printer driver a
/// *page*, and the driver feeds paper to its own form length (a thermal
/// driver's "80 x 297mm") however short the receipt is. A RAW job has no page
/// at all — the driver passes the bytes straight to the printer, so the paper
/// stops, and the cutter fires, right after the last row — exactly how the
/// Bluetooth/USB/network transports already behave.
///
/// The printer is chosen by its Windows name (see `Printing.listPrinters()`),
/// so no USB driver swap or IP address is needed.
class WindowsRawPrinterTransport extends PrinterTransport {
  WindowsRawPrinterTransport(this.printerName, {RawSpoolFn? spool})
      : _spool = spool ?? spoolRawToWindowsPrinter;

  final String printerName;
  final RawSpoolFn _spool;
  bool _connected = false;

  @override
  bool get isConnected => _connected;

  /// Nothing to open up front: the spooler is opened once per job in [write].
  @override
  Future<void> connect() async {
    if (printerName.trim().isEmpty) {
      throw StateError('No Windows printer selected');
    }
    _connected = true;
  }

  /// One call is one print job, so a receipt is never split across jobs.
  @override
  Future<void> write(List<int> bytes) async {
    if (!_connected) {
      throw StateError('Windows printer is not connected');
    }
    await _spool(printerName, Uint8List.fromList(bytes), 'KAKNNEA receipt');
  }

  @override
  Future<void> disconnect() async {
    _connected = false;
  }

  /// The spooler owns the job once [write] returns; there is no connection to
  /// hold open, so no delay is needed.
  @override
  Future<void> drain() async {}
}

/// Submits [data] to the Windows spooler as one RAW document.
///
/// Windows only. Throws [StateError] with the Win32 error code when any step
/// of the spool sequence fails (printer name not found, access denied, ...).
Future<void> spoolRawToWindowsPrinter(
    String printerName, Uint8List data, String docName) async {
  if (!Platform.isWindows) {
    throw UnsupportedError('Raw Windows printing is only available on Windows');
  }

  final namePtr = printerName.toNativeUtf16();
  final docNamePtr = docName.toNativeUtf16();
  final dataTypePtr = 'RAW'.toNativeUtf16();
  final handle = calloc<IntPtr>();
  final docInfo = calloc<DOC_INFO_1>();
  final buffer = calloc<Uint8>(data.length);
  final written = calloc<Uint32>();
  var opened = false;
  var docStarted = false;
  var pageStarted = false;

  StateError fail(String step) =>
      StateError('Windows printer "$printerName": $step failed '
          '(error ${GetLastError()})');

  try {
    if (OpenPrinter(namePtr, handle, nullptr) == 0) throw fail('OpenPrinter');
    opened = true;

    docInfo.ref
      ..pDocName = docNamePtr
      ..pOutputFile = nullptr
      ..pDatatype = dataTypePtr;
    if (StartDocPrinter(handle.value, 1, docInfo) == 0) {
      throw fail('StartDocPrinter');
    }
    docStarted = true;
    if (StartPagePrinter(handle.value) == 0) throw fail('StartPagePrinter');
    pageStarted = true;

    buffer.asTypedList(data.length).setAll(0, data);
    if (WritePrinter(handle.value, buffer, data.length, written) == 0 ||
        written.value != data.length) {
      throw fail('WritePrinter');
    }
  } finally {
    if (pageStarted) EndPagePrinter(handle.value);
    if (docStarted) EndDocPrinter(handle.value);
    if (opened) ClosePrinter(handle.value);
    calloc.free(namePtr);
    calloc.free(docNamePtr);
    calloc.free(dataTypePtr);
    calloc.free(handle);
    calloc.free(docInfo);
    calloc.free(buffer);
    calloc.free(written);
  }
}
