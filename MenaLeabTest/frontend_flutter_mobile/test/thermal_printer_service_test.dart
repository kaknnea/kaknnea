import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:frontend_flutter_mobile/features/pos/services/printing/printer_profile.dart';
import 'package:frontend_flutter_mobile/features/pos/services/printing/printer_transport.dart';
import 'package:frontend_flutter_mobile/features/pos/services/printing/thermal_printer_service.dart';

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  printSerializationTests();

  group('ThermalPrinterService.loadConfig', () {
    test('a fresh install (nothing saved yet) returns PrinterConfig.'
        'defaultConfig', () async {
      final service = ThermalPrinterService();
      final config = await service.loadConfig();
      expect(config.transportType, PrinterTransportType.pdfDriver);
      expect(config.paperSize, PrinterPaperSize.mm80);
    });

    test('corrupt stored JSON falls back to defaultConfig instead of '
        'throwing', () async {
      SharedPreferences.setMockInitialValues({
        'thermal_printer_config': 'not valid json{{{',
      });
      final service = ThermalPrinterService();
      final config = await service.loadConfig();
      expect(config.transportType, PrinterTransportType.pdfDriver);
      expect(config.paperSize, PrinterPaperSize.mm80);
    });

    test('saveConfig then loadConfig round-trips the saved value', () async {
      final service = ThermalPrinterService();
      const saved = PrinterConfig(
        transportType: PrinterTransportType.network,
        paperSize: PrinterPaperSize.mm58,
        networkHost: '10.0.0.5',
      );
      await service.saveConfig(saved);
      final loaded = await service.loadConfig();
      expect(loaded.transportType, PrinterTransportType.network);
      expect(loaded.paperSize, PrinterPaperSize.mm58);
      expect(loaded.networkHost, '10.0.0.5');
    });
  });
}

/// Records every transport event so a test can prove no two jobs interleave.
class _EventLog {
  final List<String> events = [];
}

class _FakeTransport extends PrinterTransport {
  _FakeTransport(this.name, this.log, {this.writeDelay, this.failWrite = false});

  final String name;
  final _EventLog log;
  final Duration? writeDelay;
  final bool failWrite;
  bool _connected = false;

  @override
  bool get isConnected => _connected;

  @override
  Future<void> connect() async {
    log.events.add('$name:connect');
    _connected = true;
  }

  @override
  Future<void> write(List<int> bytes) async {
    log.events.add('$name:write-start');
    if (writeDelay != null) await Future<void>.delayed(writeDelay!);
    if (failWrite) {
      log.events.add('$name:write-fail');
      throw Exception('$name failed');
    }
    log.events.add('$name:write-end');
  }

  @override
  Future<void> disconnect() async {
    log.events.add('$name:disconnect');
    _connected = false;
  }
}

void printSerializationTests() {
  const config = PrinterConfig(
    transportType: PrinterTransportType.network,
    paperSize: PrinterPaperSize.mm80,
    networkHost: '10.0.0.5',
  );

  group('ThermalPrinterService job serialization', () {
    test('two jobs started together never interleave: the second connects '
        'only after the first has fully disconnected', () async {
      final log = _EventLog();
      var n = 0;
      final service = ThermalPrinterService(
        transportFactory: (_) => _FakeTransport(
          'J${++n}',
          log,
          // The first job is slow — without the queue, J2 would connect and
          // write in the middle of it.
          writeDelay: n == 1 ? const Duration(milliseconds: 60) : null,
        ),
      );

      final a = service.printRaw([1, 2, 3], config);
      final b = service.printRaw([4, 5, 6], config);
      await Future.wait([a, b]);

      expect(log.events, [
        'J1:connect',
        'J1:write-start',
        'J1:write-end',
        'J1:disconnect',
        'J2:connect',
        'J2:write-start',
        'J2:write-end',
        'J2:disconnect',
      ]);
    });

    test('jobs run strictly first-in-first-out', () async {
      final log = _EventLog();
      var n = 0;
      final service = ThermalPrinterService(
        transportFactory: (_) => _FakeTransport('J${++n}', log),
      );

      await Future.wait([
        service.printRaw([1], config),
        service.printRaw([2], config),
        service.printRaw([3], config),
      ]);

      final connects = log.events.where((e) => e.endsWith(':connect')).toList();
      expect(connects, ['J1:connect', 'J2:connect', 'J3:connect']);
    });

    test('a failing job reports its error to ITS caller but does not wedge '
        'the queue — the next job still prints', () async {
      final log = _EventLog();
      var n = 0;
      final service = ThermalPrinterService(
        transportFactory: (_) =>
            _FakeTransport('J${++n}', log, failWrite: n == 1),
      );

      final first = service.printRaw([1], config);
      final second = service.printRaw([2], config);

      await expectLater(first, throwsException);
      await second; // must complete normally
      expect(log.events, containsAllInOrder(['J1:write-fail', 'J1:disconnect']));
      expect(log.events, containsAllInOrder(['J2:connect', 'J2:write-end']));
      expect(
        log.events.indexOf('J2:connect'),
        greaterThan(log.events.indexOf('J1:disconnect')),
      );
    });

    test('a failed job still disconnects its transport (no leaked '
        'connection)', () async {
      final log = _EventLog();
      final service = ThermalPrinterService(
        transportFactory: (_) => _FakeTransport('J1', log, failWrite: true),
      );

      await expectLater(service.printRaw([1], config), throwsException);
      expect(log.events.last, 'J1:disconnect');
    });
  });
}
