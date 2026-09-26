import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/currency_utils.dart';
import '../../../core/config/pos_theme.dart';
import '../../../core/utils/l10n_extensions.dart';
import '../../../core/widgets/admin_list_skeleton.dart';
import '../../pos/models/loyalty_models.dart';
import '../../pos/services/loyalty_service.dart';

/// Manager-facing CRUD screen for the redeemable reward catalog. ADAPTED
/// from frontend-flutter-pos/lib/features/pos/screens/
/// rewards_management_screen.dart — same list + FAB shape, but the add/edit
/// form is an `AlertDialog` (like `MobileCurrenciesScreen`'s edit dialog)
/// rather than desktop's full-width dialog, since a reward is only five
/// fields — this app's own convention already uses a dialog for admin
/// catalog items this small (see MobileCurrenciesScreen), reserving a full
/// screen for longer forms (customer create/edit).
class MobileRewardsManagementScreen extends ConsumerStatefulWidget {
  const MobileRewardsManagementScreen({super.key});

  @override
  ConsumerState<MobileRewardsManagementScreen> createState() =>
      _MobileRewardsManagementScreenState();
}

class _MobileRewardsManagementScreenState
    extends ConsumerState<MobileRewardsManagementScreen> {
  Future<void> _refresh() async {
    ref.invalidate(rewardsProvider);
    await ref.read(rewardsProvider.future);
  }

  Future<void> _openCreateReward() async {
    final saved = await _showRewardDialog();
    if (saved == true && mounted) await _refresh();
  }

  Future<void> _openEditReward(Reward reward) async {
    final saved = await _showRewardDialog(reward: reward);
    if (saved == true && mounted) await _refresh();
  }

  Future<void> _toggleActive(Reward reward, bool active) async {
    final l10n = context.l10n;
    try {
      await ref.read(loyaltyServiceProvider).updateReward(reward.id, {
        'nameEn': reward.nameEn,
        'nameKm': reward.nameKm,
        'pointsCost': reward.pointsCost,
        'discountType': reward.discountType,
        'discountValue': reward.discountValue,
        'minOrderAmount': reward.minOrderAmount,
        'minOrderRequired': reward.minOrderRequired,
        'active': active,
      });
      await _refresh();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(l10n.rewardsManagementSaveFailed('$e')),
          backgroundColor: PosTheme.errorRed,
        ),
      );
    }
  }

  Future<bool?> _showRewardDialog({Reward? reward}) {
    return showDialog<bool>(
      context: context,
      builder: (_) => _RewardFormDialog(reward: reward),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final rewardsAsync = ref.watch(rewardsProvider);
    final currency = watchCurrency(ref);

    return Scaffold(
      appBar: AppBar(
        title: Text(l10n.rewardsManagementTitle),
        actions: [
          IconButton(
            onPressed: _openCreateReward,
            icon: const Icon(Icons.add),
            tooltip: l10n.rewardsManagementAddTooltip,
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _refresh,
        child: rewardsAsync.when(
          loading: () => const AdminListSkeletonBody(),
          error: (error, _) => Center(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(l10n.rewardsManagementLoadFailed('$error')),
                const SizedBox(height: PosTheme.spacingSm),
                OutlinedButton(onPressed: _refresh, child: Text(l10n.commonRetry)),
              ],
            ),
          ),
          data: (rewards) {
            if (rewards.isEmpty) {
              return LayoutBuilder(
                builder: (context, constraints) => SingleChildScrollView(
                  physics: const AlwaysScrollableScrollPhysics(),
                  child: ConstrainedBox(
                    constraints: BoxConstraints(minHeight: constraints.maxHeight),
                    child: Center(child: Text(l10n.rewardsManagementEmpty)),
                  ),
                ),
              );
            }
            return ListView.builder(
              // Extra bottom padding so the last row's controls aren't
              // sitting under the floating add button, which would
              // otherwise intercept the tap.
              padding: const EdgeInsets.fromLTRB(
                PosTheme.spacingMd,
                PosTheme.spacingMd,
                PosTheme.spacingMd,
                96,
              ),
              itemCount: rewards.length,
              itemBuilder: (context, index) {
                final reward = rewards[index];
                final discountLabel = reward.discountType == 'PERCENT'
                    ? '${reward.discountValue.toStringAsFixed(0)}%'
                    : '-${formatAmount(reward.discountValue, currency)}';
                return Card(
                  elevation: 0,
                  margin: const EdgeInsets.only(bottom: PosTheme.spacingSm),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
                    side: BorderSide(color: PosTheme.borderColorOf(context)),
                  ),
                  child: ListTile(
                    title: Text(
                      reward.nameEn,
                      style: TextStyle(
                        fontWeight: FontWeight.w600,
                        color: reward.active
                            ? null
                            : PosTheme.textHintOf(context),
                      ),
                    ),
                    subtitle: Text(
                      reward.minOrderRequired
                          ? '${l10n.rewardsManagementPointsCostSubtitle('${reward.pointsCost}')} · $discountLabel · ${l10n.rewardsManagementMinOrderSubtitle(formatAmount(reward.minOrderAmount, currency))}'
                          : '${l10n.rewardsManagementPointsCostSubtitle('${reward.pointsCost}')} · $discountLabel',
                    ),
                    trailing: Switch(
                      value: reward.active,
                      onChanged: (v) => _toggleActive(reward, v),
                    ),
                    onTap: () => _openEditReward(reward),
                  ),
                );
              },
            );
          },
        ),
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: _openCreateReward,
        tooltip: l10n.rewardsManagementAddTooltip,
        child: const Icon(Icons.add),
      ),
    );
  }
}

class _RewardFormDialog extends ConsumerStatefulWidget {
  const _RewardFormDialog({this.reward});

  /// Null means "create a new reward"; non-null means "editing this one".
  final Reward? reward;

  @override
  ConsumerState<_RewardFormDialog> createState() => _RewardFormDialogState();
}

class _RewardFormDialogState extends ConsumerState<_RewardFormDialog> {
  late final TextEditingController _nameEnCtl;
  late final TextEditingController _nameKmCtl;
  late final TextEditingController _pointsCostCtl;
  late final TextEditingController _discountValueCtl;
  late final TextEditingController _minOrderAmountCtl;
  late String _discountType;
  late bool _active;
  late bool _requireMinOrder;
  bool _saving = false;
  String? _error;

  bool get _isEditing => widget.reward != null;

  @override
  void initState() {
    super.initState();
    final reward = widget.reward;
    _nameEnCtl = TextEditingController(text: reward?.nameEn ?? '');
    _nameKmCtl = TextEditingController(text: reward?.nameKm ?? '');
    _pointsCostCtl =
        TextEditingController(text: reward != null ? '${reward.pointsCost}' : '');
    _discountValueCtl = TextEditingController(
        text: reward != null ? _trimZeros(reward.discountValue) : '');
    _minOrderAmountCtl = TextEditingController(
        text: reward != null && reward.minOrderAmount > 0
            ? _trimZeros(reward.minOrderAmount)
            : '');
    _discountType = reward?.discountType ?? 'FIXED';
    _active = reward?.active ?? true;
    _requireMinOrder = reward?.minOrderRequired ?? false;
  }

  static String _trimZeros(double v) =>
      v == v.roundToDouble() ? v.toStringAsFixed(0) : v.toString();

  @override
  void dispose() {
    _nameEnCtl.dispose();
    _nameKmCtl.dispose();
    _pointsCostCtl.dispose();
    _discountValueCtl.dispose();
    _minOrderAmountCtl.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final l10n = context.l10n;
    final nameEn = _nameEnCtl.text.trim();
    final pointsCost = int.tryParse(_pointsCostCtl.text.trim());
    final discountValue = double.tryParse(_discountValueCtl.text.trim());
    final minOrderAmountText = _minOrderAmountCtl.text.trim();
    // Parsed (and saved) regardless of _requireMinOrder, so the number staff
    // already typed survives toggling the requirement off — it just stops
    // being enforced until switched back on.
    final minOrderAmount =
        minOrderAmountText.isEmpty ? 0.0 : double.tryParse(minOrderAmountText);
    if (nameEn.isEmpty ||
        pointsCost == null ||
        pointsCost <= 0 ||
        discountValue == null ||
        discountValue <= 0 ||
        minOrderAmount == null ||
        minOrderAmount < 0 ||
        (_requireMinOrder && minOrderAmount <= 0)) {
      setState(() => _error = l10n.errorValidation);
      return;
    }

    final request = <String, dynamic>{
      'nameEn': nameEn,
      'nameKm': _nameKmCtl.text.trim().isEmpty ? null : _nameKmCtl.text.trim(),
      'pointsCost': pointsCost,
      'discountType': _discountType,
      'discountValue': discountValue,
      'minOrderAmount': minOrderAmount,
      'minOrderRequired': _requireMinOrder,
      'active': _active,
    };

    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final service = ref.read(loyaltyServiceProvider);
      if (_isEditing) {
        await service.updateReward(widget.reward!.id, request);
      } else {
        await service.createReward(request);
      }
      if (mounted) Navigator.of(context).pop(true);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _error = l10n.rewardsManagementSaveFailed('$e');
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    return AlertDialog(
      title: Text(
        _isEditing ? l10n.rewardsManagementEditTitle : l10n.rewardsManagementAddTitle,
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
            TextField(
              controller: _pointsCostCtl,
              keyboardType: TextInputType.number,
              decoration:
                  InputDecoration(labelText: l10n.rewardsManagementPointsCostLabel),
            ),
            const SizedBox(height: PosTheme.spacingMd),
            DropdownButtonFormField<String>(
              initialValue: _discountType,
              decoration:
                  InputDecoration(labelText: l10n.rewardsManagementDiscountTypeLabel),
              items: [
                DropdownMenuItem(
                  value: 'FIXED',
                  child: Text(l10n.rewardsManagementDiscountTypeFixed),
                ),
                DropdownMenuItem(
                  value: 'PERCENT',
                  child: Text(l10n.rewardsManagementDiscountTypePercent),
                ),
              ],
              onChanged: (value) =>
                  setState(() => _discountType = value ?? _discountType),
            ),
            const SizedBox(height: PosTheme.spacingMd),
            TextField(
              controller: _discountValueCtl,
              keyboardType: const TextInputType.numberWithOptions(decimal: true),
              decoration: InputDecoration(
                labelText: l10n.rewardsManagementDiscountValueLabel,
                suffixText: _discountType == 'PERCENT' ? '%' : null,
              ),
            ),
            const SizedBox(height: PosTheme.spacingMd),
            TextField(
              controller: _minOrderAmountCtl,
              keyboardType: const TextInputType.numberWithOptions(decimal: true),
              decoration: InputDecoration(
                  labelText: l10n.rewardsManagementMinOrderAmountLabel),
            ),
            const SizedBox(height: PosTheme.spacingSm),
            SwitchListTile(
              value: _active,
              contentPadding: EdgeInsets.zero,
              title: Text(l10n.commonActive),
              onChanged: (value) => setState(() => _active = value),
            ),
            SwitchListTile(
              value: _requireMinOrder,
              contentPadding: EdgeInsets.zero,
              title: Text(l10n.rewardsManagementMinOrderLabel),
              onChanged: (value) => setState(() => _requireMinOrder = value),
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
