import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/pos_theme.dart';
import '../models/cart_models.dart';
import '../models/customer_models.dart';
import '../providers/cart_provider.dart';
import '../providers/customer_provider.dart';
import '../providers/waiting_ticket_provider.dart' as waiting;
import 'cart_items_list.dart';
import 'cart_totals.dart';
import 'waiting_tickets_dialog.dart';

/// Main cart panel with a horizontally scrollable header section.
class CartPanel extends ConsumerWidget {
  const CartPanel({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final CartState cart = ref.watch(cartProvider);
    final CartNotifier notifier = ref.read(cartProvider.notifier);

    return Stack(
      children: [
        ColoredBox(
          color: PosTheme.backgroundPage,
          child: Column(
            children: [
              _buildHeader(
                context: context,
                ref: ref,
                cart: cart,
                notifier: notifier,
              ),
              Expanded(
                child: CartItemsList(
                  items: cart.items,
                  notifier: notifier,
                ),
              ),
              CartTotals(
                cart: cart,
                notifier: notifier,
              ),
            ],
          ),
        ),

        // Loading overlay
        if (cart.loading)
          Positioned.fill(
            child: ColoredBox(
              color: Colors.black.withOpacity(0.15),
              child: const Center(
                child: CircularProgressIndicator(
                  strokeWidth: 3,
                  color: PosTheme.primaryGreen,
                ),
              ),
            ),
          ),
      ],
    );
  }

  Widget _buildHeader({
    required BuildContext context,
    required WidgetRef ref,
    required CartState cart,
    required CartNotifier notifier,
  }) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(
        horizontal: 12,
        vertical: 10,
      ),
      decoration: BoxDecoration(
        color: PosTheme.primaryGreen,
        border: const Border(
          bottom: BorderSide(
            color: PosTheme.primaryGreenDark,
            width: 1,
          ),
        ),
        boxShadow: [
          BoxShadow(
            color: PosTheme.primaryGreenDark.withOpacity(0.25),
            blurRadius: 6,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Row(
        children: [
          // Fixed receipt icon
          Container(
            width: 34,
            height: 34,
            decoration: BoxDecoration(
              color: Colors.white.withOpacity(0.16),
              borderRadius: BorderRadius.circular(
                PosTheme.radiusMedium,
              ),
              border: Border.all(
                color: Colors.white.withOpacity(0.18),
              ),
            ),
            child: const Icon(
              Icons.receipt_long_rounded,
              color: Colors.white,
              size: 19,
            ),
          ),

          const SizedBox(width: 8),

          // Fixed ticket button
          Material(
            color: Colors.transparent,
            child: InkWell(
              borderRadius: BorderRadius.circular(
                PosTheme.radiusSmall,
              ),
              onTap: () {
                ref.invalidate(
                  waiting.waitingTicketsProvider,
                );

                showDialog<void>(
                  context: context,
                  builder: (_) => const WaitingTicketsDialog(),
                );
              },
              child: const Padding(
                padding: EdgeInsets.symmetric(
                  horizontal: 4,
                  vertical: 6,
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      'Ticket',
                      style: TextStyle(
                        color: Colors.white,
                        fontSize: 17,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    SizedBox(width: 2),
                    Icon(
                      Icons.keyboard_arrow_down_rounded,
                      color: Colors.white,
                      size: 19,
                    ),
                  ],
                ),
              ),
            ),
          ),

          const SizedBox(width: 8),

          // Scrollable middle section
          Expanded(
            child: SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              physics: const BouncingScrollPhysics(),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  _ItemCountChip(
                    count: cart.items.length,
                  ),
                  const SizedBox(width: 7),
                  _OrderModeChip(
                    mode: cart.orderMode,
                    onChanged: notifier.setOrderMode,
                  ),
                  const SizedBox(width: 7),
                  _CustomerChip(
                    customerId: cart.customerId,
                  ),
                  if (cart.waitingNumber != null) ...[
                    const SizedBox(width: 7),
                    _WaitingNumberChip(
                      number: cart.waitingNumber!,
                    ),
                  ],
                ],
              ),
            ),
          ),

          const SizedBox(width: 6),

          // Fixed clear button
          IconButton(
            tooltip: 'Clear Cart',
            onPressed:
                cart.items.isNotEmpty && !cart.loading ? notifier.clear : null,
            style: IconButton.styleFrom(
              minimumSize: const Size(36, 36),
              fixedSize: const Size(36, 36),
              padding: EdgeInsets.zero,
              foregroundColor: Colors.white,
              disabledForegroundColor: Colors.white.withOpacity(0.35),
              backgroundColor: cart.items.isNotEmpty
                  ? Colors.white.withOpacity(0.14)
                  : Colors.transparent,
              disabledBackgroundColor: Colors.transparent,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(
                  PosTheme.radiusMedium,
                ),
              ),
            ),
            icon: const Icon(
              Icons.delete_sweep_outlined,
              size: 21,
            ),
          ),
        ],
      ),
    );
  }
}

/// Displays the current number of cart items.
class _ItemCountChip extends StatelessWidget {
  const _ItemCountChip({
    required this.count,
  });

  final int count;

  @override
  Widget build(BuildContext context) {
    final bool isEmpty = count == 0;

    return Container(
      constraints: const BoxConstraints(
        minWidth: 30,
        minHeight: 25,
      ),
      padding: const EdgeInsets.symmetric(
        horizontal: 9,
        vertical: 4,
      ),
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: isEmpty ? Colors.white.withOpacity(0.16) : Colors.white,
        borderRadius: BorderRadius.circular(
          PosTheme.radiusPill,
        ),
        border: isEmpty
            ? Border.all(
                color: Colors.white.withOpacity(0.2),
              )
            : null,
      ),
      child: Text(
        '$count',
        style: TextStyle(
          color: isEmpty
              ? Colors.white.withOpacity(0.75)
              : PosTheme.primaryGreenDark,
          fontSize: 11,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}

/// Tappable order-mode chip.
///
/// Each tap changes the mode in this order:
/// Dine-in → Takeaway → Delivery → Dine-in.
class _OrderModeChip extends StatelessWidget {
  const _OrderModeChip({
    required this.mode,
    required this.onChanged,
  });

  final OrderMode mode;
  final ValueChanged<OrderMode> onChanged;

  OrderMode get nextMode {
    switch (mode) {
      case OrderMode.dineIn:
        return OrderMode.takeaway;
      case OrderMode.takeaway:
        return OrderMode.delivery;
      case OrderMode.delivery:
        return OrderMode.dineIn;
    }
  }

  IconData get modeIcon {
    switch (mode) {
      case OrderMode.dineIn:
        return Icons.restaurant_rounded;
      case OrderMode.takeaway:
        return Icons.shopping_bag_outlined;
      case OrderMode.delivery:
        return Icons.delivery_dining_outlined;
    }
  }

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(
          PosTheme.radiusPill,
        ),
        onTap: () => onChanged(nextMode),
        child: Container(
          constraints: const BoxConstraints(
            minHeight: 25,
          ),
          padding: const EdgeInsets.symmetric(
            horizontal: 9,
            vertical: 5,
          ),
          decoration: BoxDecoration(
            color: Colors.white.withOpacity(0.15),
            borderRadius: BorderRadius.circular(
              PosTheme.radiusPill,
            ),
            border: Border.all(
              color: Colors.white.withOpacity(0.35),
            ),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                modeIcon,
                size: 13,
                color: Colors.white,
              ),
              const SizedBox(width: 4),
              Text(
                mode.label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 10,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Displays the waiting-ticket number.
class _WaitingNumberChip extends StatelessWidget {
  const _WaitingNumberChip({
    required this.number,
  });

  final int number;

  @override
  Widget build(BuildContext context) {
    final String displayNumber = number.toString().padLeft(3, '0');

    return Container(
      constraints: const BoxConstraints(
        minHeight: 25,
      ),
      padding: const EdgeInsets.symmetric(
        horizontal: 9,
        vertical: 5,
      ),
      decoration: BoxDecoration(
        color: PosTheme.primaryGreenDark.withOpacity(0.55),
        borderRadius: BorderRadius.circular(
          PosTheme.radiusPill,
        ),
        border: Border.all(
          color: Colors.white.withOpacity(0.3),
        ),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(
            Icons.confirmation_number_outlined,
            size: 13,
            color: Colors.white,
          ),
          const SizedBox(width: 4),
          Text(
            '#$displayNumber',
            maxLines: 1,
            style: const TextStyle(
              color: Colors.white,
              fontSize: 11,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
    );
  }
}

/// Tappable chip showing the customer attached to the cart (or "Walk-in" if
/// none). Tapping opens [_CustomerPickerDialog] to search/select a customer
/// via the ONLINE-only CustomerService (customer_service.dart) — there is no
/// offline customer list.
class _CustomerChip extends ConsumerWidget {
  const _CustomerChip({
    required this.customerId,
  });

  final int? customerId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final String label = customerId == null
        ? 'Walk-in'
        : ref.watch(customerByIdProvider(customerId!)).when(
              data: (customer) =>
                  customer?.resolvedDisplayName ?? 'Customer #$customerId',
              loading: () => 'Customer #$customerId',
              error: (_, __) => 'Customer #$customerId',
            );

    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(PosTheme.radiusPill),
        onTap: () {
          ref.read(customerProvider.notifier).load();
          showDialog<void>(
            context: context,
            builder: (_) => const _CustomerPickerDialog(),
          );
        },
        child: Container(
          constraints: const BoxConstraints(minHeight: 25),
          padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 5),
          decoration: BoxDecoration(
            color: Colors.white.withOpacity(0.15),
            borderRadius: BorderRadius.circular(PosTheme.radiusPill),
            border: Border.all(color: Colors.white.withOpacity(0.35)),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.person_outline, size: 13, color: Colors.white),
              const SizedBox(width: 4),
              ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 100),
                child: Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 10,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Search + select dialog for attaching a customer to the current cart.
/// Loads its list from `customerProvider` (ONLINE — see customer_service.dart,
/// `/api/customers`) and calls `cartProvider.notifier.setCustomer(id)` /
/// `clearCustomer()` on selection.
class _CustomerPickerDialog extends ConsumerStatefulWidget {
  const _CustomerPickerDialog();

  @override
  ConsumerState<_CustomerPickerDialog> createState() =>
      _CustomerPickerDialogState();
}

class _CustomerPickerDialogState extends ConsumerState<_CustomerPickerDialog> {
  final TextEditingController _searchCtl = TextEditingController();
  Timer? _debounce;

  @override
  void dispose() {
    _debounce?.cancel();
    _searchCtl.dispose();
    super.dispose();
  }

  void _onSearchChanged(String query) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 300), () {
      ref.read(customerProvider.notifier).load(query: query);
    });
  }

  @override
  Widget build(BuildContext context) {
    final CustomerState state = ref.watch(customerProvider);

    return AlertDialog(
      title: const Text('Select Customer'),
      contentPadding: const EdgeInsets.fromLTRB(20, 12, 20, 0),
      content: SizedBox(
        width: 360,
        height: 420,
        child: Column(
          children: [
            TextField(
              controller: _searchCtl,
              autofocus: true,
              decoration: const InputDecoration(
                hintText: 'Search name or phone',
                prefixIcon: Icon(Icons.search),
                isDense: true,
              ),
              onChanged: _onSearchChanged,
            ),
            const SizedBox(height: 8),
            Expanded(
              child: _buildBody(state),
            ),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: () {
            ref.read(cartProvider.notifier).clearCustomer();
            Navigator.of(context).pop();
          },
          child: const Text('Walk-in (no customer)'),
        ),
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: const Text('Cancel'),
        ),
      ],
    );
  }

  Widget _buildBody(CustomerState state) {
    if (state.loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (state.error != null) {
      return Center(child: Text('Failed to load customers: ${state.error}'));
    }
    if (state.customers.isEmpty) {
      return const Center(child: Text('No customers found'));
    }
    return ListView.separated(
      itemCount: state.customers.length,
      separatorBuilder: (_, __) => const Divider(height: 1),
      itemBuilder: (context, index) {
        final Customer customer = state.customers[index];
        return ListTile(
          leading: CircleAvatar(
            child: Text(
              customer.resolvedDisplayName.isNotEmpty
                  ? customer.resolvedDisplayName[0].toUpperCase()
                  : '?',
            ),
          ),
          title: Text(customer.resolvedDisplayName),
          subtitle: customer.phone != null ? Text(customer.phone!) : null,
          onTap: () {
            ref.read(cartProvider.notifier).setCustomer(customer.id);
            Navigator.of(context).pop();
          },
        );
      },
    );
  }
}
