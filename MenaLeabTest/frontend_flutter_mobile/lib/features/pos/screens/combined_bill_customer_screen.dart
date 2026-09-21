import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/pos_theme.dart';
import '../../../core/utils/l10n_extensions.dart';
import '../../../core/widgets/admin_list_skeleton.dart';
import '../providers/customer_provider.dart';

/// What [showCombinedBillCustomerScreen] resolved to — `null` means the
/// cashier backed out of the screen entirely (the combined payment attempt
/// should be aborted, same as cancelling the table picker). A non-null result
/// always means "proceed to payment", either with a picked customer or, if
/// [skipped], as a walk-in bill.
///
/// Ported from `frontend-flutter-pos/lib/features/pos/screens/
/// combined_bill_customer_screen.dart`.
class CombinedBillCustomerSelection {
  const CombinedBillCustomerSelection.picked(this.customerId)
      : skipped = false;
  const CombinedBillCustomerSelection.skipped()
      : customerId = null,
        skipped = true;

  final int? customerId;
  final bool skipped;
}

/// Full-screen customer picker shown before a combined multi-table payment,
/// when the selected tables don't already agree on one customer — see
/// `held_tickets_screen.dart`'s `_startCombinedPayment`, the only caller.
///
/// A dedicated screen rather than reusing [CustomerPickerScreen]: that one
/// either writes the pick into the cart (`setCustomer`) or, in its
/// `forCreditSelection` mode, can't offer a walk-in option at all. Here
/// "who is this whole combined bill charged to" must be able to resolve to
/// three distinct outcomes — picked, explicitly walk-in, or backed out —
/// and none of them touches `cartProvider`.
Future<CombinedBillCustomerSelection?> showCombinedBillCustomerScreen(
  BuildContext context,
) {
  return Navigator.of(context).push<CombinedBillCustomerSelection>(
    MaterialPageRoute(builder: (_) => const CombinedBillCustomerScreen()),
  );
}

class CombinedBillCustomerScreen extends ConsumerStatefulWidget {
  const CombinedBillCustomerScreen({super.key});

  @override
  ConsumerState<CombinedBillCustomerScreen> createState() =>
      _CombinedBillCustomerScreenState();
}

class _CombinedBillCustomerScreenState
    extends ConsumerState<CombinedBillCustomerScreen> {
  final TextEditingController _searchCtl = TextEditingController();
  Timer? _debounce;

  @override
  void initState() {
    super.initState();
    Future.microtask(() => ref.read(customerProvider.notifier).load());
    _searchCtl.addListener(() {
      _debounce?.cancel();
      _debounce = Timer(const Duration(milliseconds: 300), () {
        ref.read(customerProvider.notifier).load(query: _searchCtl.text.trim());
      });
    });
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _searchCtl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final state = ref.watch(customerProvider);

    return Scaffold(
      appBar: AppBar(title: Text(l10n.combinedBillCustomerScreenTitle)),
      body: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(
                PosTheme.spacingMd,
                PosTheme.spacingMd,
                PosTheme.spacingMd,
                0,
              ),
              child: Text(
                l10n.combinedBillCustomerScreenSubtitle,
                style: Theme.of(context).textTheme.bodyMedium,
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(PosTheme.spacingMd),
              child: TextField(
                controller: _searchCtl,
                decoration: InputDecoration(
                  hintText: l10n.cartPanelSearchCustomerHint,
                  prefixIcon: const Icon(Icons.search),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
                  ),
                ),
              ),
            ),
            Expanded(child: _buildBody(state)),
            Padding(
              padding: const EdgeInsets.all(PosTheme.spacingMd),
              child: SizedBox(
                width: double.infinity,
                child: OutlinedButton.icon(
                  icon: const Icon(Icons.person_outline),
                  label: Text(l10n.cartPanelWalkInNoCustomerButton),
                  onPressed: () => Navigator.of(context)
                      .pop(const CombinedBillCustomerSelection.skipped()),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildBody(CustomerState state) {
    final l10n = context.l10n;
    if (state.loading && state.customers.isEmpty) {
      return ListView(
        padding: const EdgeInsets.all(PosTheme.spacingMd),
        children: const [AdminListSkeleton()],
      );
    }
    if (state.error != null) {
      return Center(
        child: Text(l10n.cartPanelLoadCustomersFailed(state.error!)),
      );
    }
    if (state.customers.isEmpty) {
      return Center(child: Text(l10n.cartPanelNoCustomersFound));
    }
    return ListView.builder(
      itemCount: state.customers.length,
      itemBuilder: (context, i) {
        final c = state.customers[i];
        return ListTile(
          leading: const CircleAvatar(child: Icon(Icons.person)),
          title: Text(
            c.resolvedDisplayName,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
          subtitle: c.phone != null ? Text(c.phone!) : null,
          onTap: () => Navigator.of(context)
              .pop(CombinedBillCustomerSelection.picked(c.id)),
        );
      },
    );
  }
}
