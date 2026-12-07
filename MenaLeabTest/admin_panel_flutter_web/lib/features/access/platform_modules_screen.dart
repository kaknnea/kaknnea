import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/auth/session_provider.dart';
import '../../core/widgets/data_view.dart';
import '../employees/employee_form_screen.dart' show apiErrorText;
import '../reports/report_widgets.dart';

class PlatformModule {
  const PlatformModule({
    required this.moduleKey,
    required this.displayName,
    required this.category,
    required this.enabled,
    this.requires,
    this.requiredBy = const [],
    this.updatedAt,
    this.updatedBy,
  });

  factory PlatformModule.fromJson(final Map<String, dynamic> j) => PlatformModule(
        moduleKey: '${j['moduleKey'] ?? ''}',
        displayName: '${j['displayName'] ?? j['moduleKey'] ?? ''}',
        category: '${j['category'] ?? 'BUSINESS'}',
        enabled: j['enabled'] == true,
        requires: j['requires'] as String?,
        requiredBy: [for (final c in (j['requiredBy'] as List<dynamic>?) ?? const []) '$c'],
        updatedAt: j['updatedAt'] as String?,
        updatedBy: j['updatedBy'] as String?,
      );

  final String moduleKey;
  final String displayName;
  final String category;
  final bool enabled;
  final String? requires;
  final List<String> requiredBy;
  final String? updatedAt;
  final String? updatedBy;
}

final platformModulesProvider = FutureProvider.autoDispose<List<PlatformModule>>((ref) async {
  final response = await ref.watch(authServiceProvider).client.get<List<dynamic>>('/api/platform/modules');
  return [for (final r in (response.data ?? const [])) PlatformModule.fromJson(r as Map<String, dynamic>)];
});

/// Vendor-only (SUPER_ADMIN) screen to switch paid client modules and self-service entitlements ON/OFF.
/// Enforces parent/child dependencies on the backend and refreshes permissions immediately.
class PlatformModulesScreen extends ConsumerStatefulWidget {
  const PlatformModulesScreen({super.key});

  @override
  ConsumerState<PlatformModulesScreen> createState() => _PlatformModulesScreenState();
}

class _PlatformModulesScreenState extends ConsumerState<PlatformModulesScreen> {
  final Set<String> _busyKeys = <String>{};
  bool _clearingCache = false;
  bool _resettingRateLimits = false;
  bool _applyingPreset = false;

  static const Map<String, Map<String, bool>> _presets = {
    'Basic Cafe Starter': {
      'INVENTORY': false,
      'PURCHASING': false,
      'FINANCE': true,
      'CUSTOMERS_LOYALTY': true,
      'HR_EMPLOYEES': true,
      'KITCHEN_DISPLAY': false,
      'DINING_WAITER': false,
      'QR_MENU': false,
      'SELF_SERVICE_TERMINALS': false,
      'SELF_SERVICE_BRANCHES': false,
    },
    'Cafe + Inventory': {
      'INVENTORY': true,
      'PURCHASING': true,
      'FINANCE': true,
      'CUSTOMERS_LOYALTY': true,
      'HR_EMPLOYEES': true,
      'KITCHEN_DISPLAY': false,
      'DINING_WAITER': false,
      'QR_MENU': false,
      'SELF_SERVICE_TERMINALS': false,
      'SELF_SERVICE_BRANCHES': false,
    },
    'Full Restaurant': {
      'INVENTORY': true,
      'PURCHASING': true,
      'FINANCE': true,
      'CUSTOMERS_LOYALTY': true,
      'HR_EMPLOYEES': true,
      'KITCHEN_DISPLAY': true,
      'DINING_WAITER': true,
      'QR_MENU': true,
      'SELF_SERVICE_TERMINALS': false,
      'SELF_SERVICE_BRANCHES': false,
    },
  };

  Future<void> _resetRateLimits() async {
    setState(() => _resettingRateLimits = true);
    try {
      final response = await ref.read(authServiceProvider).client.post<Map<String, dynamic>>(
            '/api/platform/rate-limits/reset',
            data: const <String, String>{},
          );
      if (!mounted) return;
      final int count = (response.data?['resetBuckets'] as num?)?.toInt() ?? 0;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Reset $count rate-limit bucket${count == 1 ? '' : 's'} (data caches kept warm).')),
      );
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(apiErrorText(e))));
      }
    } finally {
      if (mounted) setState(() => _resettingRateLimits = false);
    }
  }

  Future<void> _clearAllCaches() async {
    setState(() => _clearingCache = true);
    try {
      final response = await ref.read(authServiceProvider).client.post<Map<String, dynamic>>('/api/platform/cache/clear');
      if (!mounted) return;
      final List<dynamic> cleared = (response.data?['cleared'] as List<dynamic>?) ?? const [];
      await ref.read(sessionProvider.notifier).refresh();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Cleared ${cleared.length} server caches & rate-limit buckets.')),
      );
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(apiErrorText(e))));
      }
    } finally {
      if (mounted) setState(() => _clearingCache = false);
    }
  }

  Future<void> _applyPreset(final String presetName, final List<PlatformModule> current) async {
    final target = _presets[presetName];
    if (target == null) return;
    setState(() => _applyingPreset = true);
    try {
      final byKey = {for (final m in current) m.moduleKey: m.enabled};
      int changed = 0;
      for (final entry in target.entries) {
        if (byKey[entry.key] != entry.value) {
          await ref.read(authServiceProvider).client.put<List<dynamic>>(
                '/api/platform/modules/${entry.key}',
                data: {'enabled': entry.value},
              );
          changed++;
        }
      }
      if (!mounted) return;
      ref.invalidate(platformModulesProvider);
      await ref.read(sessionProvider.notifier).refresh();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Applied "$presetName" preset ($changed module${changed == 1 ? '' : 's'} updated).')),
      );
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(apiErrorText(e))));
      }
    } finally {
      if (mounted) setState(() => _applyingPreset = false);
    }
  }

  Future<void> _toggle(final PlatformModule m, final bool next) async {
    setState(() => _busyKeys.add(m.moduleKey));
    try {
      await ref.read(authServiceProvider).client.put<List<dynamic>>(
            '/api/platform/modules/${m.moduleKey}',
            data: {'enabled': next},
          );
      if (!mounted) return;
      ref.invalidate(platformModulesProvider);
      await ref.read(sessionProvider.notifier).refresh();
      if (!mounted) return;
      String msg = '${m.displayName} ${next ? 'enabled' : 'disabled'}.';
      if (next && m.requires != null) {
        msg = '${m.displayName} enabled (required parent ${m.requires} also enabled).';
      } else if (!next && m.requiredBy.isNotEmpty) {
        msg = '${m.displayName} disabled (dependent ${m.requiredBy.join(', ')} also disabled).';
      }
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(apiErrorText(e))));
      }
    } finally {
      if (mounted) setState(() => _busyKeys.remove(m.moduleKey));
    }
  }

  Widget _groupCard(final String title, final List<PlatformModule> items) {
    if (items.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: ReportCard(
        title: title,
        scrollable: false,
        child: Column(
          children: [
            for (int i = 0; i < items.length; i++) ...[
              if (i > 0) const Divider(height: 1),
              SwitchListTile(
                key: ValueKey('module-switch-${items[i].moduleKey}'),
                title: Row(
                  children: [
                    Flexible(child: Text(items[i].displayName, style: const TextStyle(fontWeight: FontWeight.w600))),
                    if (items[i].requires != null) ...[
                      const SizedBox(width: 8),
                      Chip(
                        label: Text('Requires: ${items[i].requires}', style: const TextStyle(fontSize: 11)),
                        visualDensity: VisualDensity.compact,
                      ),
                    ],
                  ],
                ),
                subtitle: Text(
                  items[i].updatedBy != null
                      ? '${items[i].moduleKey} · Last updated by ${items[i].updatedBy}'
                      : items[i].moduleKey,
                ),
                value: items[i].enabled,
                onChanged: (_applyingPreset || _busyKeys.contains(items[i].moduleKey)) ? null : (v) => _toggle(items[i], v),
              ),
            ],
          ],
        ),
      ),
    );
  }

  @override
  Widget build(final BuildContext context) {
    final AsyncValue<List<PlatformModule>> async = ref.watch(platformModulesProvider);
    return DataView(
      filters: const [
        Chip(avatar: Icon(Icons.verified_user_outlined, size: 18), label: Text('Vendor SUPER_ADMIN Controls')),
      ],
      actions: [
        OutlinedButton.icon(
          key: const ValueKey('platform-reset-rate-limits'),
          onPressed: _resettingRateLimits ? null : _resetRateLimits,
          icon: _resettingRateLimits
              ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2))
              : const Icon(Icons.speed_outlined, size: 18),
          label: const Text('Reset Rate Limits'),
        ),
        OutlinedButton.icon(
          key: const ValueKey('platform-clear-cache'),
          onPressed: _clearingCache ? null : _clearAllCaches,
          icon: _clearingCache
              ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2))
              : const Icon(Icons.cleaning_services_outlined, size: 18),
          label: const Text('Clear All Caches'),
        ),
        IconButton(
          key: const ValueKey('platform-modules-refresh'),
          tooltip: 'Refresh modules',
          onPressed: () => ref.invalidate(platformModulesProvider),
          icon: const Icon(Icons.refresh),
        ),
      ],
      refreshing: async.isRefreshing,
      child: async.when(
        skipLoadingOnReload: true,
        loading: () => const Center(child: Padding(padding: EdgeInsets.all(48), child: CircularProgressIndicator())),
        error: (e, _) => DataViewMessage(
          icon: Icons.cloud_off_outlined,
          title: 'Could not load platform modules',
          body: apiErrorText(e),
          onRetry: () => ref.invalidate(platformModulesProvider),
        ),
        data: (modules) {
          final business = modules.where((m) => m.category == 'BUSINESS').toList();
          final companion = modules.where((m) => m.category == 'COMPANION').toList();
          final scaling = modules.where((m) => m.category == 'SCALING').toList();
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: const EdgeInsets.only(bottom: 16),
                child: ReportCard(
                  title: 'Quick Client Package Presets',
                  scrollable: false,
                  child: Padding(
                    padding: const EdgeInsets.all(12),
                    child: Wrap(
                      spacing: 12,
                      runSpacing: 8,
                      children: [
                        FilledButton.tonalIcon(
                          key: const ValueKey('preset-cafe-starter'),
                          onPressed: _applyingPreset ? null : () => _applyPreset('Basic Cafe Starter', modules),
                          icon: const Icon(Icons.local_cafe_outlined, size: 18),
                          label: const Text('Basic Cafe Starter'),
                        ),
                        FilledButton.tonalIcon(
                          key: const ValueKey('preset-cafe-inventory'),
                          onPressed: _applyingPreset ? null : () => _applyPreset('Cafe + Inventory', modules),
                          icon: const Icon(Icons.inventory_2_outlined, size: 18),
                          label: const Text('Cafe + Inventory'),
                        ),
                        FilledButton.tonalIcon(
                          key: const ValueKey('preset-full-restaurant'),
                          onPressed: _applyingPreset ? null : () => _applyPreset('Full Restaurant', modules),
                          icon: const Icon(Icons.restaurant_outlined, size: 18),
                          label: const Text('Full Restaurant'),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
              _groupCard('Business & Back-Office Modules', business),
              _groupCard('Companion Apps & Dining Add-Ons', companion),
              _groupCard('Client Self-Service Scaling Add-Ons (Default OFF)', scaling),
            ],
          );
        },
      ),
    );
  }
}
