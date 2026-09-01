import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/providers/auth_provider.dart';
import '../../../core/providers/language_provider.dart';
import '../../../core/widgets/language_switch.dart';
import '../../../l10n/generated/app_localizations.dart';
import '../models/kitchen_ticket.dart';
import '../providers/kitchen_ticket_events_provider.dart';
import '../providers/kitchen_tickets_provider.dart';
import '../services/kitchen_ticket_events_client.dart';
import '../services/printing/kitchen_ticket_pdf_service.dart';
import '../services/printing/kitchen_ticket_printer_service.dart';
import '../widgets/kitchen_status_column.dart';
import 'account_settings_screen.dart';
import 'kitchen_printer_settings_screen.dart';

/// Kitchen Display screen: three status columns (WAITING / COOKING /
/// FINISHED), all live — driven by `waitingTicketsProvider`/
/// `cookingTicketsProvider`/`finishedTicketsProvider`, fed by
/// `KITCHEN_TICKET_CREATED`/`KITCHEN_STATUS_CHANGED` events received over
/// the backend's existing `/ws/qr-orders` feed (see
/// `kitchen_ticket_events_client.dart` and `kitchen_tickets_provider.dart`).
/// "Start Cooking" on a WAITING card moves it to COOKING; "Finish" on a
/// COOKING card moves it to FINISHED. FINISHED cards have no further kitchen
/// action — delivery confirmation (CUSTOMER_RECEIVED) is the Waiter app's
/// job, never shown or triggered here (see `KitchenTicket.status`'s doc
/// comment). "Print Ticket" is available on every card, independent of
/// status — a Khmer-safe manual print (see `kitchen_ticket_pdf_service.dart`)
/// is the only way a ticket ever gets printed; nothing prints automatically.
class KitchenDisplayScreen extends ConsumerWidget {
  const KitchenDisplayScreen({super.key});

  @override
  Widget build(final BuildContext context, final WidgetRef ref) {
    final user = ref.watch(currentUserProvider);
    final waitingTickets = ref.watch(waitingTicketsProvider);
    final cookingTickets = ref.watch(cookingTicketsProvider);
    final finishedTickets = ref.watch(finishedTicketsProvider);
    final connectionState = ref.watch(kitchenTicketEventsProvider);
    final language = ref.watch(appLanguageProvider);
    final l10n = AppLocalizations.of(context);

    Future<void> printTicket(final KitchenTicket ticket) async {
      // Paper size comes from the same Settings → Kitchen Printer config
      // the ESC/POS transports use, so a PDF/driver print job matches
      // whatever small thermal printer (58mm, 80mm, ...) is actually loaded
      // instead of a single hardcoded page width.
      final config =
          await ref.read(kitchenTicketPrinterServiceProvider).loadConfig();
      if (!context.mounted) return;
      final pdfBytes = await ref.read(kitchenTicketPdfServiceProvider).buildPdf(
            context,
            ticket,
            language: language,
            l10n: l10n,
            paperSize: config.paperSize,
          );
      await ref.read(kitchenTicketPdfServiceProvider).printPdf(pdfBytes);
    }

    return Scaffold(
      appBar: AppBar(
        title: Text(l10n.appTitle),
        actions: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 8),
            child: Center(
              child: Icon(
                Icons.circle,
                size: 12,
                color: connectionState ==
                        KitchenTicketEventsConnectionState.connected
                    ? Colors.green
                    : Colors.red,
              ),
            ),
          ),
          const LanguageSwitch(),
          if (user != null)
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 8),
              child: Center(child: Text(user.fullName)),
            ),
          IconButton(
            icon: const Icon(Icons.print_outlined),
            tooltip: l10n.kitchenPrinterSettings,
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute<void>(
                builder: (_) => const KitchenPrinterSettingsScreen(),
              ),
            ),
          ),
          IconButton(
            icon: const Icon(Icons.settings_outlined),
            tooltip: l10n.kitchenAccountSettings,
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute<void>(
                builder: (_) => const AccountSettingsScreen(),
              ),
            ),
          ),
          IconButton(
            icon: const Icon(Icons.logout),
            tooltip: l10n.kitchenLogout,
            onPressed: () => ref.read(authProvider.notifier).logout(),
          ),
        ],
      ),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Expanded(
              child: KitchenStatusColumn(
                title: l10n.statusWaiting,
                color: Colors.orange,
                tickets: waitingTickets,
                language: language,
                onPrint: printTicket,
                action: KitchenTicketAction(
                  label: l10n.actionStartCooking,
                  icon: Icons.local_fire_department,
                  onPressed: (final ticket) => ref
                      .read(kitchenTicketsProvider.notifier)
                      .startCooking(ticket.id),
                ),
              ),
            ),
            const SizedBox(width: 20),
            Expanded(
              child: KitchenStatusColumn(
                title: l10n.statusCooking,
                color: Colors.blue,
                tickets: cookingTickets,
                language: language,
                onPrint: printTicket,
                action: KitchenTicketAction(
                  label: l10n.actionFinish,
                  icon: Icons.check_circle,
                  onPressed: (final ticket) => ref
                      .read(kitchenTicketsProvider.notifier)
                      .finish(ticket.id),
                ),
              ),
            ),
            const SizedBox(width: 20),
            Expanded(
              child: KitchenStatusColumn(
                title: l10n.statusFinished,
                color: Colors.green,
                tickets: finishedTickets,
                language: language,
                onPrint: printTicket,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
