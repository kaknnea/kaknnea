import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/pos_theme.dart';
import '../../../core/services/api_service.dart';
import '../../../core/utils/l10n_extensions.dart';
import '../../../core/widgets/admin_list_skeleton.dart';
import '../../pos/models/discount_models.dart';
import '../../pos/services/discount_service.dart';

/// OWNER/MANAGER-facing CRUD screen for the named discount catalog. ADAPTED
/// from frontend-flutter-pos/lib/features/pos/screens/
/// discount_management_screen.dart — same list + FAB shape and add/edit
/// `AlertDialog` (this app's convention for admin catalog items this small,
/// see [MobileRewardsManagementScreen]). Reached from the Catalog Management
/// hub, which only shows the entry to OWNER/MANAGER. Unlike rewards, a
/// discount can be deleted outright (nothing references one by id).
class MobileDiscountManagementScreen extends ConsumerStatefulWidget {
  const MobileDiscountManagementScreen({super.key});

  @override
  ConsumerState<MobileDiscountManagementScreen> createState() =>
      _MobileDiscountManagementScreenState();
}

class _MobileDiscountManagementScreenState
    extends ConsumerState<MobileDiscountManagementScreen> {
  Future<void> _refresh() async {
    ref.invalidate(discountsProvider);
    await ref.read(discountsProvider.future);
  }

  Future<void> _openCreateDiscount() async {
    final saved = await _showDiscountDialog();
    if (saved == true && mounted) await _refresh();
  }

  Future<void> _openEditDiscount(Discount discount) async {
    final saved = await _showDiscountDialog(discount: discount);
    if (saved == true && mounted) await _refresh();
  }

  Future<void> _toggleActive(Discount discount, bool active) async {
    final l10n = context.l10n;
    try {
      await ref.read(discountServiceProvider).updateDiscount(discount.id, {
        'nameEn': discount.nameEn,
        'nameKm': discount.nameKm,
        'discountType': discount.discountType,
        'discountValue': discount.discountValue,
        'active': active,
      });
      await _refresh();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            l10n.discountManagementSaveFailed(
              e is ApiException ? e.message : '$e',
            ),
          ),
          backgroundColor: PosTheme.errorRed,
        ),
      );
    }
  }

  Future<void> _confirmAndDelete(Discount discount) async {
    final l10n = context.l10n;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(l10n.discountManagementDeleteTitle),
        content: Text(l10n.discountManagementDeleteMessage(discount.nameEn)),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(false),
            child: Text(l10n.commonCancel),
          ),
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: Text(
              l10n.commonDelete,
              style: TextStyle(color: PosTheme.errorRed),
            ),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;

    try {
      await ref.read(discountServiceProvider).deleteDiscount(discount.id);
      await _refresh();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            l10n.discountManagementDeleteFailed(
              e is ApiException ? e.message : '$e',
            ),
          ),
          backgroundColor: PosTheme.errorRed,
        ),
      );
    }
  }

  Future<bool?> _showDiscountDialog({Discount? discount}) {
    return showDialog<bool>(
      context: context,
      builder: (_) => _DiscountFormDialog(discount: discount),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final discountsAsync = ref.watch(discountsProvider);

    return Scaffold(
      appBar: AppBar(
        title: Text(l10n.discountManagementTitle),
        actions: [
          IconButton(
            onPressed: _openCreateDiscount,
            icon: const Icon(Icons.add),
            tooltip: l10n.discountManagementAddTooltip,
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _refresh,
        child: discountsAsync.when(
          loading: () => const AdminListSkeletonBody(),
          error: (error, _) => Center(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(l10n.discountManagementLoadFailed('$error')),
                const SizedBox(height: PosTheme.spacingSm),
                OutlinedButton(
                  onPressed: _refresh,
                  child: Text(l10n.commonRetry),
                ),
              ],
            ),
          ),
          data: (discounts) {
            if (discounts.isEmpty) {
              return LayoutBuilder(
                builder: (context, constraints) => SingleChildScrollView(
                  physics: const AlwaysScrollableScrollPhysics(),
                  child: ConstrainedBox(
                    constraints: BoxConstraints(
                      minHeight: constraints.maxHeight,
                    ),
                    child: Center(child: Text(l10n.discountManagementEmpty)),
                  ),
                ),
              );
            }
            return ListView.builder(
              // Extra bottom padding so the last row's Switch/delete button
              // isn't sitting under the floating add button, which would
              // otherwise intercept the tap.
              padding: const EdgeInsets.fromLTRB(
                PosTheme.spacingMd,
                PosTheme.spacingMd,
                PosTheme.spacingMd,
                96,
              ),
              itemCount: discounts.length,
              itemBuilder: (context, index) {
                final discount = discounts[index];
                final valueLabel = discount.discountType == 'PERCENT'
                    ? '${discount.discountValue.toStringAsFixed(0)}%'
                    : discount.discountValue.toStringAsFixed(2);
                final typeLabel = discount.discountType == 'PERCENT'
                    ? l10n.discountManagementDiscountTypePercent
                    : l10n.discountManagementDiscountTypeFixed;
                return Card(
                  elevation: 0,
                  margin: const EdgeInsets.only(bottom: PosTheme.spacingSm),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
                    side: BorderSide(color: PosTheme.borderColorOf(context)),
                  ),
                  child: ListTile(
                    title: Text(
                      discount.nameEn,
                      style: TextStyle(
                        fontWeight: FontWeight.w600,
                        color: discount.active
                            ? null
                            : PosTheme.textHintOf(context),
                      ),
                    ),
                    subtitle: Text('$typeLabel · $valueLabel'),
                    trailing: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Switch(
                          value: discount.active,
                          onChanged: (v) => _toggleActive(discount, v),
                        ),
                        IconButton(
                          onPressed: () => _confirmAndDelete(discount),
                          icon: Icon(
                            Icons.delete_outline,
                            color: PosTheme.errorRed,
                          ),
                          tooltip: l10n.commonDelete,
                        ),
                      ],
                    ),
                    onTap: () => _openEditDiscount(discount),
                  ),
                );
              },
            );
          },
        ),
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: _openCreateDiscount,
        tooltip: l10n.discountManagementAddTooltip,
        child: const Icon(Icons.add),
      ),
    );
  }
}

class _DiscountFormDialog extends ConsumerStatefulWidget {
  const _DiscountFormDialog({this.discount});

  /// Null means "create a new discount"; non-null means "editing this one".
  final Discount? discount;

  @override
  ConsumerState<_DiscountFormDialog> createState() =>
      _DiscountFormDialogState();
}

class _DiscountFormDialogState extends ConsumerState<_DiscountFormDialog> {
  late final TextEditingController _nameEnCtl;
  late final TextEditingController _nameKmCtl;
  late final TextEditingController _discountValueCtl;
  late String _discountType;
  late bool _active;
  bool _saving = false;
  String? _error;

  bool get _isEditing => widget.discount != null;

  @override
  void initState() {
    super.initState();
    final discount = widget.discount;
    _nameEnCtl = TextEditingController(text: discount?.nameEn ?? '');
    _nameKmCtl = TextEditingController(text: discount?.nameKm ?? '');
    _discountValueCtl = TextEditingController(
      text: discount != null ? _trimZeros(discount.discountValue) : '',
    );
    _discountType = discount?.discountType ?? 'FIXED';
    _active = discount?.active ?? true;
  }

  static String _trimZeros(double v) =>
      v == v.roundToDouble() ? v.toStringAsFixed(0) : v.toString();

  @override
  void dispose() {
    _nameEnCtl.dispose();
    _nameKmCtl.dispose();
    _discountValueCtl.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final l10n = context.l10n;
    final nameEn = _nameEnCtl.text.trim();
    final discountValue = double.tryParse(_discountValueCtl.text.trim());
    if (nameEn.isEmpty || discountValue == null || discountValue <= 0) {
      setState(() => _error = l10n.errorValidation);
      return;
    }

    final request = <String, dynamic>{
      'nameEn': nameEn,
      'nameKm': _nameKmCtl.text.trim().isEmpty ? null : _nameKmCtl.text.trim(),
      'discountType': _discountType,
      'discountValue': discountValue,
      'active': _active,
    };

    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final service = ref.read(discountServiceProvider);
      if (_isEditing) {
        await service.updateDiscount(widget.discount!.id, request);
      } else {
        await service.createDiscount(request);
      }
      if (mounted) Navigator.of(context).pop(true);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _error = l10n.discountManagementSaveFailed(
          e is ApiException ? e.message : '$e',
        );
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    return AlertDialog(
      title: Text(
        _isEditing
            ? l10n.discountManagementEditTitle
            : l10n.discountManagementAddTitle,
      ),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            TextField(
              controller: _nameEnCtl,
              decoration: InputDecoration(labelText: l10n.formNameEn),
            ),
            const SizedBox(height: PosTheme.spacingMd),
            TextField(
              controller: _nameKmCtl,
              decoration: InputDecoration(labelText: l10n.formNameKm),
            ),
            const SizedBox(height: PosTheme.spacingMd),
            DropdownButtonFormField<String>(
              initialValue: _discountType,
              decoration: InputDecoration(
                labelText: l10n.discountManagementDiscountTypeLabel,
              ),
              items: [
                DropdownMenuItem(
                  value: 'FIXED',
                  child: Text(l10n.discountManagementDiscountTypeFixed),
                ),
                DropdownMenuItem(
                  value: 'PERCENT',
                  child: Text(l10n.discountManagementDiscountTypePercent),
                ),
              ],
              onChanged: (value) =>
                  setState(() => _discountType = value ?? _discountType),
            ),
            const SizedBox(height: PosTheme.spacingMd),
            TextField(
              controller: _discountValueCtl,
              keyboardType: const TextInputType.numberWithOptions(
                decimal: true,
              ),
              decoration: InputDecoration(
                labelText: l10n.discountManagementDiscountValueLabel,
                suffixText: _discountType == 'PERCENT' ? '%' : null,
              ),
            ),
            const SizedBox(height: PosTheme.spacingSm),
            SwitchListTile(
              value: _active,
              contentPadding: EdgeInsets.zero,
              title: Text(l10n.commonActive),
              onChanged: (value) => setState(() => _active = value),
            ),
            if (_error != null) ...[
              const SizedBox(height: PosTheme.spacingSm),
              Text(_error!, style: TextStyle(color: PosTheme.errorRed)),
            ],
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: _saving ? null : () => Navigator.of(context).pop(false),
          child: Text(l10n.commonCancel),
        ),
        FilledButton(
          onPressed: _saving ? null : _save,
          child: _saving
              ? const SizedBox(
                  width: 16,
                  height: 16,
                  child: CircularProgressIndicator(strokeWidth: 2),
                )
              : Text(l10n.commonSave),
        ),
      ],
    );
  }
}
