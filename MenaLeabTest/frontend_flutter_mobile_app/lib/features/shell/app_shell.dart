import 'package:flutter/material.dart';

import '../../core/utils/l10n_extensions.dart';
import '../pos/screens/held_tickets_page.dart';
import '../pos/screens/receipts_page.dart';
import '../pos/screens/register_page.dart';
import 'more_page.dart';

/// The phone's main navigation: a bottom bar with Register, Tickets, Receipts
/// and More. Register, Tickets and Receipts are real; More lists the management areas.
class AppShell extends StatefulWidget {
  const AppShell({super.key});

  @override
  State<AppShell> createState() => _AppShellState();
}

class _AppShellState extends State<AppShell> {
  int _index = 0;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final pages = <Widget>[
      const RegisterPage(),
      HeldTicketsPage(onResumed: () => setState(() => _index = 0)),
      const ReceiptsPage(),
      const MorePage(),
    ];
    return Scaffold(
      body: IndexedStack(index: _index, children: pages),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _index,
        onDestinationSelected: (i) => setState(() => _index = i),
        destinations: [
          NavigationDestination(
            icon: const Icon(Icons.point_of_sale_outlined),
            selectedIcon: const Icon(Icons.point_of_sale),
            label: l10n.posDrawerRegister,
          ),
          NavigationDestination(
            icon: const Icon(Icons.history_outlined),
            selectedIcon: const Icon(Icons.history),
            label: l10n.mobileNavTickets,
          ),
          NavigationDestination(
            icon: const Icon(Icons.receipt_long_outlined),
            selectedIcon: const Icon(Icons.receipt_long),
            label: l10n.navReceipts,
          ),
          NavigationDestination(
            icon: const Icon(Icons.menu),
            selectedIcon: const Icon(Icons.menu_open),
            label: l10n.mobileNavMore,
          ),
        ],
      ),
    );
  }
}
