import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/pos_theme.dart';
import '../../../core/utils/l10n_extensions.dart';
import '../../../core/widgets/admin_list_skeleton.dart';
import '../providers/cart_provider.dart';
import '../providers/customer_provider.dart';

/// ADAPTED from the customer-selection PART of `frontend-flutter-pos/lib/
/// features/pos/widgets/cart_panel.dart` (its `_showCustomerPicker`-style
/// dialog — search field, Walk-in button, customer list). Presented here
/// as a full screen (this task's mobile UI convention for pickers reached
/// from the More tab / cart) rather than an `AlertDialog`, since a phone
/// keyboard + a dialog's fixed width don't combine well for a search list.
/// Selecting a customer calls `cartProvider.notifier.setCustomer()`;
/// "Walk-in" calls `clearCustomer()`. Both pop the screen afterward.
///
/// [forCreditSelection] switches this into a plain picker for callers that
/// don't have a cart in play at all (dining-session credit settlement, via
/// `DiningSessionTicketCard._openSessionCredit` — a session has no cart to
/// attach a customer to; it needs the picked customer id handed straight
/// back). In that mode: the "no customer" walk-in button is hidden (session
/// credit always needs a real customer to owe the balance to — offering
/// "none" would just be a dead end), nothing touches `cartProvider`, and
/// picking a customer pops with that `int` id instead (`Navigator.pop<int>`)
/// — the caller should push this with `MaterialPageRoute<int>` and await
/// the result.
class CustomerPickerScreen extends ConsumerStatefulWidget {
  const CustomerPickerScreen({super.key, this.forCreditSelection = false});

  final bool forCreditSelection;

  @override
  ConsumerState<CustomerPickerScreen> createState() =>
      _CustomerPickerScreenState();
}

class _CustomerPickerScreenState extends ConsumerState<CustomerPickerScreen> {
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

  void _select(int? customerId) {
    if (widget.forCreditSelection) {
      // Credit selection always needs a real customer (see class doc
      // comment) — the walk-in button is hidden in this mode, so
      // customerId is never null here.
      Navigator.of(context).pop(customerId);
      return;
    }
    if (customerId == null) {
      ref.read(cartProvider.notifier).clearCustomer();
    } else {
      ref.read(cartProvider.notifier).setCustomer(customerId);
    }
    Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final state = ref.watch(customerProvider);

    return Scaffold(
      appBar: AppBar(title: Text(l10n.cartSelectCustomer)),
      body: Column(
        children: [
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
          if (!widget.forCreditSelection) ...[
            Padding(
              padding:
                  const EdgeInsets.symmetric(horizontal: PosTheme.spacingMd),
              child: SizedBox(
                width: double.infinity,
                child: OutlinedButton.icon(
                  icon: const Icon(Icons.person_outline),
                  label: Text(l10n.cartPanelWalkInNoCustomerButton),
                  onPressed: () => _select(null),
                ),
              ),
            ),
            const SizedBox(height: PosTheme.spacingSm),
          ],
          Expanded(child: _buildBody(state)),
        ],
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
      return Center(child: Text(l10n.cartPanelLoadCustomersFailed(state.error!)));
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
          onTap: () => _select(c.id),
        );
      },
    );
  }
}
