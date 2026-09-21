import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/currency_utils.dart';
import '../../../core/config/pos_theme.dart';
import '../../../core/utils/l10n_extensions.dart';
import '../models/loyalty_models.dart';
import '../providers/customer_provider.dart';
import '../services/loyalty_service.dart';

/// ADAPTED from frontend-flutter-pos/lib/features/pos/widgets/
/// reward_picker_dialog.dart — presented as a full screen (this app's
/// picker convention, see CustomerPickerScreen's doc comment) rather than
/// an AlertDialog, since a phone's screen doesn't suit a fixed-size dialog
/// as well as a push/pop screen does. Pops the picked ({Reward, discount})
/// record, or nothing on cancel/back — the caller (PaymentScreen) applies
/// it to the cart itself, same dialog-returns-a-result-only convention
/// CustomerPickerScreen already uses.
class RewardPickerScreen extends ConsumerWidget {
  const RewardPickerScreen({
    super.key,
    required this.customerId,
    required this.subtotal,
  });

  final int customerId;
  final double subtotal;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = context.l10n;
    final rewardsAsync = ref.watch(rewardsProvider);
    final customerAsync = ref.watch(customerByIdProvider(customerId));
    final pointsBalance = customerAsync.valueOrNull?.loyaltyPoints ?? 0;
    final currency = watchCurrency(ref);

    return Scaffold(
      appBar: AppBar(title: Text(l10n.loyaltyRedeemRewardTitle)),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(PosTheme.spacingMd),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(l10n.loyaltyPointsBalance('$pointsBalance')),
              ],
            ),
          ),
          const Divider(height: 1),
          Expanded(
            child: rewardsAsync.when(
              loading: () => const Center(child: CircularProgressIndicator()),
              error: (error, _) =>
                  Center(child: Text(l10n.loyaltyLoadRewardsFailed('$error'))),
              data: (rewards) {
                if (rewards.isEmpty) {
                  return Center(child: Text(l10n.loyaltyNoRewardsAvailable));
                }
                return ListView.separated(
                  itemCount: rewards.length,
                  separatorBuilder: (_, _) => const Divider(height: 1),
                  itemBuilder: (context, index) {
                    final reward = rewards[index];
                    final hasEnoughPoints = pointsBalance >= reward.pointsCost;
                    // Only enforced while the reward's own toggle is on — the
                    // configured amount is kept even when it's switched off.
                    final hasEnoughOrderTotal =
                        !reward.minOrderRequired || subtotal >= reward.minOrderAmount;
                    final affordable = hasEnoughPoints && hasEnoughOrderTotal;
                    final discountAmount = reward.discountAmountFor(subtotal);
                    final costText =
                        l10n.loyaltyRewardCost('${reward.pointsCost}');
                    return ListTile(
                      enabled: affordable,
                      title: Text(reward.nameEn),
                      subtitle: Text(
                        reward.minOrderRequired
                            ? '$costText · ${l10n.loyaltyRewardMinOrderRequirement(formatAmount(reward.minOrderAmount, currency))}'
                            : costText,
                        style: !hasEnoughOrderTotal && hasEnoughPoints
                            ? TextStyle(
                                color: Theme.of(context).colorScheme.error)
                            : null,
                      ),
                      trailing: Text(
                        '-${formatAmount(discountAmount, currency)}',
                        style: const TextStyle(fontWeight: FontWeight.bold),
                      ),
                      onTap: affordable
                          ? () => Navigator.of(context).pop((
                                reward: reward,
                                discountAmount: discountAmount,
                              ))
                          : null,
                    );
                  },
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

/// Pushes [RewardPickerScreen] and awaits its result — same
/// push-a-screen-and-await convention as `CustomerPickerScreen`'s callers.
Future<({Reward reward, double discountAmount})?> showRewardPickerScreen(
  BuildContext context, {
  required int customerId,
  required double subtotal,
}) {
  return Navigator.of(context).push<({Reward reward, double discountAmount})>(
    MaterialPageRoute(
      builder: (_) =>
          RewardPickerScreen(customerId: customerId, subtotal: subtotal),
    ),
  );
}
