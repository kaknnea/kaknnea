import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/services/api_service.dart';
import '../models/waiter_ticket.dart';

/// Reads the waiter's order-ticket list, combining two backend sources
/// into one unified pipeline (see `WaiterTicket`'s doc comment):
///
/// - `GET /api/pos/sales?status=HOLD` — orders not yet accepted into the
///   kitchen's flow (`SUBMITTED`), or accepted an instant ago with no
///   kitchen ticket row yet (`ACCEPTED`; in practice this backend always
///   creates the kitchen ticket in the same transaction as accepting, so
///   this bucket is typically empty — it's kept correct rather than
///   dropped, in case that ever changes).
/// - `GET /api/pos/kitchen-tickets?status=...` — orders already in the
///   kitchen's WAITING/COOKING/FINISHED pipeline, or delivered
///   (`CUSTOMER_RECEIVED`).
///
/// Every non-cancelled kitchen ticket status is fetched, plus CANCELLED
/// (excluded from the merged list, but needed to correctly exclude
/// already-ticketed sales from the "still open, no ticket yet" bucket
/// above — otherwise a cancelled order's Sale, whose `acceptanceStatus`
/// stays `ACCEPTED` forever, would wrongly reappear as "Accepted").
class WaiterTicketService {
  WaiterTicketService(this._apiService);
  final ApiService _apiService;

  static const _allTicketStatuses = [
    'WAITING',
    'COOKING',
    'FINISHED',
    'CUSTOMER_RECEIVED',
    'CANCELLED',
  ];

  Future<List<WaiterTicket>> listTickets() async {
    final results = await Future.wait<List<dynamic>>([
      _apiService.get<List<dynamic>>(
        '/api/pos/sales',
        queryParameters: const {'status': 'HOLD'},
      ),
      _apiService.get<List<dynamic>>(
        '/api/pos/kitchen-tickets',
        queryParameters: const {'status': _allTicketStatuses},
      ),
    ]);

    final openSales = results[0].cast<Map<String, dynamic>>();
    final allTickets = results[1].cast<Map<String, dynamic>>();
    final ticketedSaleIds = allTickets
        .map((final t) => (t['saleId'] as num).toInt())
        .toSet();

    final tickets = <WaiterTicket>[];

    for (final sale in openSales) {
      final acceptanceStatus = sale['acceptanceStatus'] as String?;
      final saleId = (sale['id'] as num).toInt();
      if ((acceptanceStatus == 'SUBMITTED' || acceptanceStatus == 'ACCEPTED') &&
          !ticketedSaleIds.contains(saleId)) {
        tickets.add(WaiterTicket.fromSaleJson(sale));
      }
    }

    for (final ticket in allTickets) {
      if (ticket['status'] != 'CANCELLED') {
        tickets.add(WaiterTicket.fromKitchenTicketJson(ticket));
      }
    }

    tickets.sort((final a, final b) => (a.time ?? '').compareTo(b.time ?? ''));
    return tickets;
  }

  /// FINISHED -> CUSTOMER_RECEIVED. Backend rejects (400) if the ticket
  /// isn't currently FINISHED — see `KitchenTicketService#markCustomerReceived`.
  Future<WaiterTicket> markCustomerReceived(final int kitchenTicketId) async {
    final data = await _apiService.post<Map<String, dynamic>>(
      '/api/pos/kitchen-tickets/$kitchenTicketId/customer-received',
    );
    return WaiterTicket.fromKitchenTicketJson(data);
  }
}

final Provider<WaiterTicketService> waiterTicketServiceProvider =
    Provider<WaiterTicketService>(
        (final Ref ref) => WaiterTicketService(ref.watch(apiServiceProvider)));
