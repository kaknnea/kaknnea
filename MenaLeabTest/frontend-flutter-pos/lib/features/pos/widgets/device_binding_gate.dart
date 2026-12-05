import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/pos_theme.dart';
import '../../../core/providers/auth_provider.dart';
import '../../../core/providers/device_register_provider.dart';
import '../../../core/providers/store_context_provider.dart';
import '../../../core/utils/l10n_extensions.dart';
import '../../../core/utils/register_access.dart';

/// Keeps the Register (cart) and the Shift screen out of reach of a POS device that is not bound to a register.
///
/// Nothing is guessed for an unbound device: whoever holds `SHIFTS_REGISTERS_BIND_DEVICE` is sent to Register & POS Device to bind it,
/// everyone else is told to ask a system administrator. The device status is the one [deviceRegisterProvider] loads from `GET /api/devices/current`;
/// until it has answered (or when it could not be asked) the page stays closed too. The server refuses to open a shift from an unbound
/// device as well (`DEVICE_NOT_REGISTERED`) - this only decides what is offered.
///
/// Approved exceptions: the device setup pages are never behind this gate (they are how a device gets bound), and a page opened with
/// [allowTopManagement] (the Dashboard) lets top management through on any device - the server exempts all-stores callers from its own
/// device check too (DeviceContextFilter, `SYSTEM_GLOBAL_ACCESS`). Everyone else needs the bound device there as well.
class DeviceBindingGate extends ConsumerWidget {
  const DeviceBindingGate({super.key, required this.child, this.allowTopManagement = false});

  final Widget child;

  /// Let top management (the server's `allStoresAccess`) through without a bound device.
  final bool allowTopManagement;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(currentUserProvider);
    if (user == null) return child; // signed out: the login flow owns the screen
    if (allowTopManagement && ref.watch(hasBackofficeAccessProvider)) return child;
    final device = ref.watch(deviceRegisterProvider);
    return device.when(
      loading: () => const _GateScaffold(key: ValueKey('device-gate-loading'), child: CircularProgressIndicator()),
      error: (_, __) => _GateScaffold(
        key: const ValueKey('device-gate-load-failed'),
        child: _GateCard(
          icon: Icons.cloud_off_outlined,
          title: context.l10n.deviceGateNotRegisteredTitle,
          body: context.l10n.deviceGateLoadFailedBody,
          actions: [_refreshButton(context, ref), _logoutButton(context, ref)],
        ),
      ),
      data: (context0) {
        if (context0 == null) {
          // not asked yet (the provider loads right after sign-in)
          return const _GateScaffold(key: ValueKey('device-gate-loading'), child: CircularProgressIndicator());
        }
        if (context0.deviceBound) return child;
        final l10n = context.l10n;
        if (RegisterAccess.canManageDeviceRegister(user)) {
          return _GateScaffold(
            key: const ValueKey('device-gate-unbound-manager'),
            child: _GateCard(
              icon: Icons.link_off_outlined,
              title: l10n.deviceGateUnboundTitle,
              body: l10n.deviceGateUnboundBody,
              actions: [
                FilledButton.icon(
                  key: const ValueKey('device-gate-open-setup'),
                  icon: const Icon(Icons.settings_outlined),
                  label: Text(l10n.deviceGateOpenSetup),
                  onPressed: () => Navigator.of(context).pushNamed('/register-device'),
                ),
                _refreshButton(context, ref),
              ],
            ),
          );
        }
        return _GateScaffold(
          key: const ValueKey('device-gate-unbound-cashier'),
          child: _GateCard(
            icon: Icons.lock_outline,
            title: l10n.deviceGateNotRegisteredTitle,
            body: l10n.deviceGateNotRegisteredBody,
            actions: [_refreshButton(context, ref), _logoutButton(context, ref)],
          ),
        );
      },
    );
  }

  Widget _refreshButton(BuildContext context, WidgetRef ref) => OutlinedButton.icon(
        key: const ValueKey('device-gate-refresh'),
        icon: const Icon(Icons.refresh),
        label: Text(context.l10n.deviceGateRefresh),
        onPressed: () => ref.read(deviceRegisterProvider.notifier).refresh(),
      );

  Widget _logoutButton(BuildContext context, WidgetRef ref) => TextButton.icon(
        key: const ValueKey('device-gate-logout'),
        icon: const Icon(Icons.logout_rounded),
        label: Text(context.l10n.authLogout),
        style: TextButton.styleFrom(foregroundColor: PosTheme.errorRed),
        onPressed: () async {
          final navigator = Navigator.of(context);
          await ref.read(authProvider.notifier).logout();
          if (!navigator.mounted) return;
          navigator.pushNamedAndRemoveUntil('/login', (route) => false);
        },
      );
}

class _GateScaffold extends StatelessWidget {
  const _GateScaffold({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) => Scaffold(
        body: SafeArea(child: Center(child: Padding(padding: const EdgeInsets.all(24), child: child))),
      );
}

class _GateCard extends StatelessWidget {
  const _GateCard({required this.icon, required this.title, required this.body, required this.actions});

  final IconData icon;
  final String title;
  final String body;
  final List<Widget> actions;

  @override
  Widget build(BuildContext context) => ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 420),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 56, color: PosTheme.errorRed),
            const SizedBox(height: 16),
            Text(title, textAlign: TextAlign.center, style: Theme.of(context).textTheme.headlineSmall),
            const SizedBox(height: 8),
            Text(body, textAlign: TextAlign.center, style: TextStyle(color: PosTheme.textSecondaryOf(context))),
            const SizedBox(height: 24),
            for (final a in actions) Padding(padding: const EdgeInsets.only(bottom: 8), child: a),
          ],
        ),
      );
}
