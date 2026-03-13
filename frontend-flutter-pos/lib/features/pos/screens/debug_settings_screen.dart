import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import '../../../core/config/app_config.dart';

/// Lightweight debug/settings page that lets developers toggle feature flags.
/// Only visible in debug mode (`kDebugMode`).
class DebugSettingsScreen extends StatefulWidget {
  const DebugSettingsScreen({super.key});

  @override
  State<DebugSettingsScreen> createState() => _DebugSettingsScreenState();
}

class _DebugSettingsScreenState extends State<DebugSettingsScreen> {
  late bool _useApiCart;
  late bool _syncHeldTickets;

  @override
  void initState() {
    super.initState();
    _useApiCart = AppConfig.useApiCartService;
    _syncHeldTickets = AppConfig.enableHeldTicketSync;
  }

  void _save() {
    setState(() {
      AppConfig.useApiCartService = _useApiCart;
      AppConfig.enableHeldTicketSync = _syncHeldTickets;
    });
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('Settings updated')),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (!kDebugMode) {
      return const Scaffold(
        body: Center(child: Text('Unavailable in release mode')),
      );
    }
    return Scaffold(
      appBar: AppBar(title: const Text('Debug Settings')),
      body: ListView(
        children: [
          SwitchListTile(
            title: const Text('Use API cart service'),
            value: _useApiCart,
            onChanged: (v) => setState(() => _useApiCart = v),
          ),
          SwitchListTile(
            title: const Text('Enable held-ticket sync'),
            value: _syncHeldTickets,
            onChanged: (v) => setState(() => _syncHeldTickets = v),
          ),
          Padding(
            padding: const EdgeInsets.all(16.0),
            child: ElevatedButton(
              onPressed: _save,
              child: const Text('Apply'),
            ),
          ),
        ],
      ),
    );
  }
}
