import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/pos_theme.dart';
import '../../../core/utils/l10n_extensions.dart';
import '../../../core/utils/receipt_date_format.dart';
import '../../../l10n/generated/app_localizations.dart';
import '../../pos/models/loyalty_models.dart';
import '../../pos/services/loyalty_service.dart';
import '../../pos/widgets/loyalty_reward_banner.dart';

/// Ported from `frontend-flutter-pos/lib/features/pos/screens/
/// customer_loyalty_history_screen.dart` — a plain full-screen route already
/// suits a phone, so the layout is unchanged.
///
/// A customer's whole points ledger, with their progress toward every
/// reward on top — opened from the customer detail screen's loyalty card,
/// which only has room for the single nearest reward.
class MobileCustomerLoyaltyHistoryScreen extends ConsumerWidget {
  final String customerName;
  final int points;

  /// Newest first, as the backend returns it.
  final List<PointsTransaction> history;

  const MobileCustomerLoyaltyHistoryScreen({
    super.key,
    required this.customerName,
    required this.points,
    required this.history,
  });

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = context.l10n;
    final rewards =
        ref
            .watch(rewardsProvider)
            .maybeWhen(data: (r) => r, orElse: () => const <Reward>[])
            .where((r) => r.active)
            .toList()
          ..sort((a, b) => a.pointsCost.compareTo(b.pointsCost));

    return Scaffold(
      appBar: AppBar(
        title: Text(
          '${l10n.customerManagementLoyaltyHistoryTitle} · $customerName',
          overflow: TextOverflow.ellipsis,
        ),
      ),
      body: CustomScrollView(
        slivers: [
          SliverPadding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
            sliver: SliverList(
              delegate: SliverChildListDelegate([
                _BalanceCard(points: points),
                if (rewards.isNotEmpty) ...[
                  const SizedBox(height: 20),
                  _SectionTitle(l10n.customerManagementLoyaltyRewardsSection),
                  for (final reward in rewards) ...[
                    const SizedBox(height: 10),
                    LoyaltyRewardBanner(
                      progress: RewardProgress(reward: reward, points: points),
                    ),
                  ],
                ],
                const SizedBox(height: 20),
                _SectionTitle(l10n.customerManagementLoyaltyHistorySection),
                const SizedBox(height: 10),
                if (history.isEmpty)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 24),
                    child: Center(
                      child: Text(
                        l10n.customerManagementLoyaltyNoActivity,
                        style: TextStyle(color: PosTheme.textHintOf(context)),
                      ),
                    ),
                  ),
              ]),
            ),
          ),
          // Lazy: a long-standing regular can have hundreds of ledger rows.
          SliverPadding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
            sliver: SliverList.separated(
              itemCount: history.length,
              separatorBuilder: (_, _) => const SizedBox(height: 8),
              itemBuilder: (_, i) => _HistoryRow(tx: history[i]),
            ),
          ),
        ],
      ),
    );
  }
}

class _BalanceCard extends StatelessWidget {
  final int points;

  const _BalanceCard({required this.points});

  @override
  Widget build(BuildContext context) {
    return Card(
      elevation: 0,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
        side: BorderSide(color: PosTheme.borderColorOf(context)),
      ),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Row(
          children: [
            Icon(Icons.stars_rounded, size: 22, color: PosTheme.primaryGreen),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                context.l10n.customerManagementLoyaltyBalanceLabel,
                style: TextStyle(
                  fontSize: 14,
                  color: PosTheme.textSecondaryOf(context),
                ),
              ),
            ),
            Text(
              '$points',
              style: TextStyle(
                fontWeight: FontWeight.w700,
                fontSize: 22,
                color: PosTheme.primaryGreenDark,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _SectionTitle extends StatelessWidget {
  final String text;

  const _SectionTitle(this.text);

  @override
  Widget build(BuildContext context) => Text(
    text,
    style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
  );
}

class _HistoryRow extends StatelessWidget {
  final PointsTransaction tx;

  const _HistoryRow({required this.tx});

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final positive = tx.points >= 0;
    final accent = positive ? PosTheme.successGreen : PosTheme.errorRed;
    final created = tx.createdAt;
    final note = tx.note?.trim();
    final secondary = TextStyle(
      fontSize: 12,
      color: PosTheme.textSecondaryOf(context),
    );

    return Card(
      elevation: 0,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
        side: BorderSide(color: PosTheme.borderColorOf(context)),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        child: Row(
          children: [
            Container(
              width: 32,
              height: 32,
              decoration: BoxDecoration(
                color: accent.withValues(alpha: 0.12),
                shape: BoxShape.circle,
              ),
              child: Icon(
                positive ? Icons.add : Icons.remove,
                size: 18,
                color: accent,
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    pointsTransactionLabel(l10n, tx.type),
                    style: const TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  if (created != null)
                    Text(_formatDateTime(created), style: secondary),
                  if (note != null && note.isNotEmpty)
                    Text(note, style: secondary),
                ],
              ),
            ),
            const SizedBox(width: 12),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(
                  '${positive ? '+' : ''}${tx.points}',
                  style: TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w700,
                    color: accent,
                  ),
                ),
                Text(
                  l10n.customerManagementLoyaltyBalanceAfter(
                    '${tx.balanceAfter}',
                  ),
                  style: secondary,
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

/// Ledger row title for a backend transaction type — EARN / REDEEM / ADJUST
/// plus their *_REVERSE counterparts written when a sale is refunded.
/// Unknown types (a newer backend) show as their raw code.
String pointsTransactionLabel(AppLocalizations l10n, String type) =>
    switch (type) {
      'EARN' => l10n.customerManagementLoyaltyTxEarned,
      'REDEEM' => l10n.customerManagementLoyaltyTxRedeemed,
      'ADJUST' => l10n.customerManagementLoyaltyTxAdjusted,
      'EARN_REVERSE' => l10n.customerManagementLoyaltyTxEarnReverse,
      'REDEEM_REVERSE' => l10n.customerManagementLoyaltyTxRedeemReverse,
      _ => type,
    };

String _formatDateTime(DateTime dt) {
  final hh = dt.hour.toString().padLeft(2, '0');
  final mm = dt.minute.toString().padLeft(2, '0');
  return '${formatReceiptDate(dt)} · $hh:$mm';
}
