import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/pos_theme.dart';
import '../../../core/utils/l10n_extensions.dart';
import '../../../core/widgets/form_section_skeleton.dart';
import '../../pos/providers/product_provider.dart';
import '../../pos/services/settings_service.dart';

/// Ported from the Tax card in `frontend-flutter-pos/lib/features/pos/
/// screens/settings_modules_screen.dart`: the shop's Tax Mode — two switches
/// that behave as a single either/or choice (turning one on turns the other
/// off), plus a third state where both are off and nothing is taxed at all.
///
/// **Item Tax**: each product is taxed at its own Taxable switch/rate (set on
/// the product — see mobile_create_item_screen.dart).
/// **Global Tax**: every product is taxed at ONE flat rate (below), ignoring
/// each product's own switch/rate entirely.
///
/// Only affects sales made from now on — completed sales keep the tax they
/// were made with.
class MobileTaxSettingsScreen extends ConsumerStatefulWidget {
  const MobileTaxSettingsScreen({super.key});

  @override
  ConsumerState<MobileTaxSettingsScreen> createState() =>
      _MobileTaxSettingsScreenState();
}

class _MobileTaxSettingsScreenState
    extends ConsumerState<MobileTaxSettingsScreen> {
  bool _itemTaxModeEnabled = true;
  bool _globalTaxModeEnabled = false;
  late final TextEditingController _globalTaxRateCtl;
  bool _loaded = false;
  bool _loading = true;
  bool _saving = false;
  Object? _error;

  @override
  void initState() {
    super.initState();
    _globalTaxRateCtl = TextEditingController(text: '0');
    _load();
  }

  @override
  void dispose() {
    _globalTaxRateCtl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final tax = await ref.read(settingsServiceProvider).getTax();
      // itemTaxModeEnabled/globalTaxModeEnabled are the current fields; an
      // older backend only ever sends the legacy taxEnabled/showTax alias,
      // which meant "per-item, on" — map that the same way the backend does.
      final legacyOn =
          tax['taxEnabled'] as bool? ?? tax['showTax'] as bool? ?? true;
      _itemTaxModeEnabled = tax['itemTaxModeEnabled'] as bool? ?? legacyOn;
      _globalTaxModeEnabled = tax['globalTaxModeEnabled'] as bool? ?? false;
      final globalRate = (tax['taxRate'] as num?)?.toDouble() ?? 0;
      _globalTaxRateCtl.text = (globalRate * 100).toStringAsFixed(2);
      _loaded = true;
    } catch (e) {
      _error = e;
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _save() async {
    final l10n = context.l10n;
    final percent = double.tryParse(_globalTaxRateCtl.text.trim());
    if (_globalTaxModeEnabled &&
        (percent == null || percent < 0 || percent > 100)) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(l10n.formInvalidValue),
          backgroundColor: PosTheme.errorRed,
        ),
      );
      return;
    }
    setState(() => _saving = true);
    try {
      await ref.read(settingsServiceProvider).updateTax({
        'itemTaxModeEnabled': _itemTaxModeEnabled,
        'globalTaxModeEnabled': _globalTaxModeEnabled,
        if (percent != null) 'taxRate': percent / 100,
      });
      // Every product's effective rate depends on the mode, so reload the
      // catalog now rather than waiting for the backend's refresh signal.
      unawaited(ref.read(productsProvider.notifier).refresh());
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(l10n.settingsSaveTax)));
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('${l10n.errorGeneric}: $e'),
            backgroundColor: PosTheme.errorRed,
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    return Scaffold(
      appBar: AppBar(title: Text(l10n.settingsTax)),
      body: _loading
          ? const FormSectionSkeleton(sectionCount: 1)
          : _error != null && !_loaded
          ? Center(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text('$_error'),
                  const SizedBox(height: PosTheme.spacingSm),
                  OutlinedButton(
                    onPressed: _load,
                    child: Text(l10n.commonRetry),
                  ),
                ],
              ),
            )
          : ListView(
              padding: const EdgeInsets.all(PosTheme.spacingMd),
              children: [
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  title: Text(l10n.settingsItemTaxTitle),
                  subtitle: Text(l10n.settingsItemTaxHint),
                  value: _itemTaxModeEnabled,
                  onChanged: (v) => setState(() {
                    _itemTaxModeEnabled = v;
                    if (v) _globalTaxModeEnabled = false;
                  }),
                ),
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  title: Text(l10n.settingsGlobalTaxRateTitle),
                  subtitle: Text(l10n.settingsGlobalTaxRateHint),
                  value: _globalTaxModeEnabled,
                  onChanged: (v) => setState(() {
                    _globalTaxModeEnabled = v;
                    if (v) _itemTaxModeEnabled = false;
                  }),
                ),
                const SizedBox(height: PosTheme.spacingSm),
                TextField(
                  controller: _globalTaxRateCtl,
                  enabled: _globalTaxModeEnabled,
                  keyboardType: const TextInputType.numberWithOptions(
                    decimal: true,
                  ),
                  decoration: InputDecoration(
                    labelText: l10n.settingsGlobalTaxRateLabel,
                    suffixText: '%',
                    border: const OutlineInputBorder(),
                  ),
                ),
                if (!_itemTaxModeEnabled && !_globalTaxModeEnabled) ...[
                  const SizedBox(height: PosTheme.spacingSm),
                  Text(
                    l10n.settingsTaxModeBothOffHint,
                    style: TextStyle(
                      fontSize: 12,
                      color: PosTheme.textSecondaryOf(context),
                    ),
                  ),
                ],
                const SizedBox(height: PosTheme.spacingLg),
                FilledButton(
                  onPressed: _saving ? null : _save,
                  child: Text(l10n.commonSave),
                ),
              ],
            ),
    );
  }
}
