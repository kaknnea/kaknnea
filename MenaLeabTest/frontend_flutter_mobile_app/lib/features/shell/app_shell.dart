import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/providers/auth_provider.dart';
import '../../core/utils/l10n_extensions.dart';
import '../pos/providers/dining_session_provider.dart';
import '../pos/providers/held_ticket_provider.dart';
import '../pos/providers/receipt_provider.dart';
import '../pos/screens/drawer_permissions.dart';
import '../pos/screens/held_tickets_page.dart';
import '../pos/screens/receipts_page.dart';
import '../pos/screens/register_page.dart';
import 'more_page.dart';

/// The phone's main navigation: a bottom bar with Register, Tickets, Receipts and More.
/// Register, Tickets and Receipts are shown by permission (the same map as the drawer and the More page, `POS_SALE`): a
/// user who cannot sell, such as an accountant or a system administrator, sees only More. More lists the other areas.
class AppShell extends ConsumerStatefulWidget {
  const AppShell({super.key});

  @override
  ConsumerState<AppShell> createState() => _AppShellState();
}

enum _Tab { register, tickets, receipts, more }

class _AppShellState extends ConsumerState<AppShell> {
  _Tab _current = _Tab.register;

  /// The tabs are kept alive (IndexedStack), so each page's own initState load
  /// only ran once at startup. Reload the data a tab shows every time it is
  /// opened - otherwise a ticket just held on Register appears without its
  /// table session (the session list is stale) and new receipts are missing.
  void _reloadTab(_Tab tab) {
    final container = ProviderScope.containerOf(context);
    if (tab == _Tab.tickets) {
      container.read(heldTicketProvider.notifier).loadHeldTickets();
      container.read(diningSessionsProvider.notifier).loadOpenSessions();
    } else if (tab == _Tab.receipts) {
      container
          .read(receiptProvider.notifier)
          .loadActiveShiftSales(paged: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final user = ref.watch(currentUserProvider);
    bool shows(String route) => DrawerPermissions.canOpen(user, route);
    final tabs = <_Tab>[
      if (shows('pos')) _Tab.register,
      if (shows('open-tickets')) _Tab.tickets,
      if (shows('receipts')) _Tab.receipts,
      _Tab.more,
    ];
    // The user's permissions can change while the app is open (a role edit): never stay on a tab that is gone.
    final current = tabs.contains(_current) ? _current : tabs.first;
    final index = tabs.indexOf(current);
    Widget page(_Tab t) => switch (t) {
          _Tab.register => const RegisterPage(),
          _Tab.tickets => HeldTicketsPage(
              onResumed: () => setState(() => _current = _Tab.register)),
          _Tab.receipts => const ReceiptsPage(),
          _Tab.more => const MorePage(),
        };
    NavigationDestination destination(_Tab t) => switch (t) {
          _Tab.register => NavigationDestination(
              icon: const Icon(Icons.point_of_sale_outlined),
              selectedIcon: const Icon(Icons.point_of_sale),
              label: l10n.posDrawerRegister,
            ),
          _Tab.tickets => NavigationDestination(
              icon: const Icon(Icons.history_outlined),
              selectedIcon: const Icon(Icons.history),
              label: l10n.mobileNavTickets,
            ),
          _Tab.receipts => NavigationDestination(
              icon: const Icon(Icons.receipt_long_outlined),
              selectedIcon: const Icon(Icons.receipt_long),
              label: l10n.navReceipts,
            ),
          _Tab.more => NavigationDestination(
              icon: const Icon(Icons.menu),
              selectedIcon: const Icon(Icons.menu_open),
              label: l10n.mobileNavMore,
            ),
        };
    return Scaffold(
      body: IndexedStack(index: index, children: [for (final t in tabs) page(t)]),
      // One destination only (More): a bar with a single item adds nothing.
      bottomNavigationBar: tabs.length < 2
          ? null
          : NavigationBar(
              selectedIndex: index,
              onDestinationSelected: (i) {
                setState(() => _current = tabs[i]);
                _reloadTab(tabs[i]);
              },
              destinations: [for (final t in tabs) destination(t)],
            ),
    );
  }
}
