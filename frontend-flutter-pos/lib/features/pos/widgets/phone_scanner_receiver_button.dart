import 'dart:async';
import 'dart:math';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/app_config.dart';
import '../providers/cart_provider.dart';
import '../services/scanner_relay_role.dart';

class PhoneScannerReceiverButton extends ConsumerStatefulWidget {
  const PhoneScannerReceiverButton({super.key});

  @override
  ConsumerState<PhoneScannerReceiverButton> createState() =>
      _PhoneScannerReceiverButtonState();
}

class _PhoneScannerReceiverButtonState
    extends ConsumerState<PhoneScannerReceiverButton> {
  final ScannerRelayClient _relay = ScannerRelayClient();
  final ValueNotifier<_PhoneScannerStatus> _status =
      ValueNotifier(const _PhoneScannerStatus());

  StreamSubscription<ScannerRelayMessage>? _messageSubscription;
  StreamSubscription<ScannerRelayConnectionState>? _stateSubscription;
  String? _sessionCode;

  @override
  void initState() {
    super.initState();
    _messageSubscription = _relay.messages.listen(_handleRelayMessage);
    _stateSubscription = _relay.connectionStates.listen((state) {
      final _PhoneScannerStatus current = _status.value;
      _status.value = current.copyWith(
        relayConnected: state == ScannerRelayConnectionState.connected,
        error: state == ScannerRelayConnectionState.disconnected &&
                _sessionCode != null
            ? current.error
            : null,
      );
      if (mounted) {
        setState(() {});
      }
    });
  }

  @override
  void dispose() {
    unawaited(_messageSubscription?.cancel());
    unawaited(_stateSubscription?.cancel());
    unawaited(_relay.dispose());
    _status.dispose();
    super.dispose();
  }

  Future<void> _startSession() async {
    if (_sessionCode != null &&
        _relay.state == ScannerRelayConnectionState.connected) {
      return;
    }

    final String sessionCode = _generateSessionCode();
    _sessionCode = sessionCode;
    _status.value = const _PhoneScannerStatus(
      message: 'Connecting POS to scanner relay...',
    );

    try {
      await _relay.connect(
        serverBaseUrl: AppConfig.apiBaseUrl,
        sessionCode: sessionCode,
        role: ScannerRelayRole.pos,
      );
      _status.value = const _PhoneScannerStatus(
        relayConnected: true,
        message: 'Waiting for phone scanner',
      );
    } catch (_) {
      _status.value = const _PhoneScannerStatus(
        error: 'Could not start phone scanner session',
      );
    }

    if (mounted) {
      setState(() {});
    }
  }

  Future<void> _stopSession({String? message}) async {
    _sessionCode = null;

    _status.value = _PhoneScannerStatus(
      message: message ?? 'Scanner session stopped',
    );

    if (mounted) {
      setState(() {});
    }

    await _relay.disconnect();
  }

  Future<void> _openSessionDialog() async {
    await _startSession();
    if (!mounted) {
      return;
    }

    await showDialog<void>(
      context: context,
      builder: (BuildContext dialogContext) {
        return AlertDialog(
          title: const Row(
            children: [
              Icon(Icons.phone_android),
              SizedBox(width: 10),
              Text('Phone scanner'),
            ],
          ),
          content: SizedBox(
            width: 440,
            child: ValueListenableBuilder<_PhoneScannerStatus>(
              valueListenable: _status,
              builder: (context, status, _) {
                return Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const Text(
                      'On the phone, open Phone 1D Scanner. Enter the '
                      'Windows computer/server LAN address and this code:',
                    ),
                    const SizedBox(height: 16),
                    SelectableText(
                      _sessionCode ?? 'Unavailable',
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        fontSize: 30,
                        fontWeight: FontWeight.w800,
                        letterSpacing: 4,
                      ),
                    ),
                    const SizedBox(height: 8),
                    TextButton.icon(
                      onPressed: _sessionCode == null
                          ? null
                          : () {
                              Clipboard.setData(
                                ClipboardData(text: _sessionCode!),
                              );
                            },
                      icon: const Icon(Icons.copy),
                      label: const Text('Copy session code'),
                    ),
                    const SizedBox(height: 12),
                    _StatusLine(status: status),
                    const SizedBox(height: 12),
                    const Text(
                      'Example phone URL: http://192.168.1.10:8081\n'
                      'Do not enter localhost on the phone.',
                      style: TextStyle(fontSize: 12),
                    ),
                  ],
                );
              },
            ),
          ),
          actions: [
            TextButton(
              onPressed: () {
                Navigator.of(dialogContext).pop();

                unawaited(
                  _stopSession(
                    message: 'Scanner session stopped',
                  ),
                );
              },
              child: const Text('Stop session'),
            ),
            FilledButton(
              onPressed: () => Navigator.of(dialogContext).pop(),
              child: const Text('Keep running'),
            ),
          ],
        );
      },
    );
  }

  Future<void> _handleRelayMessage(
    ScannerRelayMessage message,
  ) async {
    if (!mounted) {
      return;
    }

    switch (message.type) {
      case 'ready':
        _status.value = const _PhoneScannerStatus(
          relayConnected: true,
          message: 'Waiting for phone scanner',
        );
        break;
      case 'scanner_connected':
        _status.value = const _PhoneScannerStatus(
          relayConnected: true,
          phoneConnected: true,
          message: 'Phone connected and ready',
        );
        break;
      case 'scanner_disconnected':
        unawaited(
          _stopSession(
            message: 'Phone disconnected — session stopped',
          ),
        );
        return;
      case 'barcode':
        final String barcode = message.value?.trim() ?? '';
        if (barcode.isEmpty) {
          return;
        }

        final BarcodeAddResult result =
            await ref.read(cartProvider.notifier).addProductByBarcode(barcode);

        if (!mounted) {
          return;
        }

        ScaffoldMessenger.of(context)
          ..hideCurrentSnackBar()
          ..showSnackBar(SnackBar(
            content: Text(result.message),
            backgroundColor: result.added ? Colors.green : Colors.red,
            duration: const Duration(milliseconds: 1200),
          ));

        _status.value = _status.value.copyWith(
          phoneConnected: true,
          message: result.message,
        );
        break;
      case 'error':
        _status.value = _status.value.copyWith(
          error: message.message ?? 'Scanner relay error',
        );
        break;
    }

    if (mounted) {
      setState(() {});
    }
  }

  String _generateSessionCode() {
    const String alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    final Random random = Random.secure();
    return List<String>.generate(
      8,
      (_) => alphabet[random.nextInt(alphabet.length)],
    ).join();
  }

  @override
  Widget build(BuildContext context) {
    final bool phoneConnected = _status.value.phoneConnected;

    return IconButton(
      key: const Key('phone_scanner_button'),
      tooltip:
          phoneConnected ? 'Phone scanner connected' : 'Connect phone scanner',
      icon: Icon(
        phoneConnected ? Icons.phonelink_ring : Icons.phonelink_setup,
        color: phoneConnected ? Colors.green : null,
      ),
      onPressed: _openSessionDialog,
    );
  }
}

class _StatusLine extends StatelessWidget {
  const _StatusLine({required this.status});

  final _PhoneScannerStatus status;

  @override
  Widget build(BuildContext context) {
    final bool ready = status.relayConnected && status.phoneConnected;
    final Color color = status.error != null
        ? Colors.red
        : ready
            ? Colors.green
            : Colors.orange;

    return Row(
      children: [
        Icon(
          ready ? Icons.check_circle : Icons.info_outline,
          color: color,
        ),
        const SizedBox(width: 8),
        Expanded(
          child: Text(
            status.error ?? status.message ?? 'Scanner session is stopped',
            style: TextStyle(
              color: color,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
      ],
    );
  }
}

class _PhoneScannerStatus {
  const _PhoneScannerStatus({
    this.relayConnected = false,
    this.phoneConnected = false,
    this.message,
    this.error,
  });

  final bool relayConnected;
  final bool phoneConnected;
  final String? message;
  final String? error;

  _PhoneScannerStatus copyWith({
    bool? relayConnected,
    bool? phoneConnected,
    String? message,
    String? error,
  }) {
    return _PhoneScannerStatus(
      relayConnected: relayConnected ?? this.relayConnected,
      phoneConnected: phoneConnected ?? this.phoneConnected,
      message: message ?? this.message,
      error: error,
    );
  }
}
