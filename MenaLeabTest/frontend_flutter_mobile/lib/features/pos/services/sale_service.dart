import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/services/api_service.dart';
import '../models/dining_session_models.dart';

/// Ported from `frontend-flutter-pos/lib/features/pos/services/
/// sale_service.dart` — COPY/ADAPT NEARLY EXACTLY, full file. Only
/// `createSale`/`paySale`/`getReceipt` have real callers through Day 11
/// (`payment_screen.dart`'s checkout chain); the rest
/// (`getPaymentMethods`/`getSale`/`getActiveShiftSales`/`refundSale`/
/// `listSales`) are here because this is a single, small, cohesive service
/// class describing the shared backend's whole `/api/pos/sales` contract —
/// splitting it into a partial port (as `customer_service.dart`'s permanent
/// admin-CRUD boundary does) would be a false economy for methods later
/// days (12/18/refunds) genuinely need, not a permanent scope line like
/// customer CRUD is.
class PaymentMethodDto {
  final int id;
  final String code;
  final String name;
  final bool isCash;
  final bool active;

  PaymentMethodDto({
    required this.id,
    required this.code,
    required this.name,
    required this.isCash,
    required this.active,
  });

  factory PaymentMethodDto.fromJson(Map<String, dynamic> json) {
    return PaymentMethodDto(
      id: json['id'] as int,
      code: json['code'] as String,
      name: json['name'] as String,
      isCash: json['cash'] as bool? ?? json['isCash'] as bool? ?? false,
      active: json['active'] as bool? ?? true,
    );
  }
}

class SaleResponse {
  final int id;
  final String? invoiceNumber;
  final String status;
  final double grandTotal;
  final double paidAmount;
  final int? customerId;
  final String? customerName;
  final String? cashierName;
  final String? createdAt;
  final String? currency;
  final List<PaymentSummary> payments;

  /// The table this order was placed for — null for a walk-in/takeaway
  /// sale with no table. Mirrors `Sale.table`/`SaleDtos.SaleResponse
  /// .tableId`/`.tableNumber` (backend).
  final int? tableId;
  final String? tableNumber;

  /// Credit/pay-later fields — null when this sale was never a credit sale.
  /// `creditStatus` (OPEN/PARTIALLY_PAID/PAID/OVERDUE/EXPIRED/CANCELLED) is
  /// computed server-side; see the backend's `SaleService.computeCreditStatus`
  /// — the client never derives this itself for an authoritative view.
  final String? creditDueAt;
  final String? creditExpiresAt;
  final String? creditStatus;

  /// Set when this sale was settled as part of a table dining-session bill
  /// (`DiningSessionService.payOpenBill`) rather than paid individually —
  /// the human-facing bill number shown on that session's combined
  /// receipt. Null for a normal single-Sale payment. See
  /// `dining_session_models.dart`'s `SessionBillReceipt.billNumber`.
  final String? billNumber;

  /// Set when this sale's bill was paid together with other tables' bills
  /// in one combined payment (`DiningSessionService.payCombined`) — the
  /// combined receipt's own number. Null otherwise. See
  /// `dining_session_models.dart`'s `CombinedBillReceipt.combinedBillNumber`.
  final String? combinedBillNumber;

  /// The reward redeemed on this sale, if any — see Sale.redeemedReward (backend).
  final int? redeemedRewardId;
  final String? redeemedRewardName;
  final int pointsRedeemed;

  /// Points earned by this specific sale — only meaningful right after
  /// `pay()` succeeds (0 before payment). See SaleService#pay (backend).
  final int pointsEarned;

  /// The customer's points balance right after this sale settled — null if
  /// no customer is attached.
  final int? customerLoyaltyPoints;

  SaleResponse({
    required this.id,
    this.invoiceNumber,
    required this.status,
    required this.grandTotal,
    required this.paidAmount,
    this.customerId,
    this.customerName,
    this.cashierName,
    this.createdAt,
    this.currency,
    this.payments = const [],
    this.tableId,
    this.tableNumber,
    this.creditDueAt,
    this.creditExpiresAt,
    this.creditStatus,
    this.billNumber,
    this.combinedBillNumber,
    this.redeemedRewardId,
    this.redeemedRewardName,
    this.pointsRedeemed = 0,
    this.pointsEarned = 0,
    this.customerLoyaltyPoints,
  });

  /// What's still owed on this sale. Rounded to cents to avoid floating-point
  /// residue (e.g. 2.9999999999999996) causing a full-balance repayment to
  /// be rejected as "exceeds balance" — matches source's defensive rounding.
  double get remainingBalance {
    final raw = grandTotal - paidAmount;
    final rounded = (raw * 100).round() / 100;
    return rounded < 0 ? 0 : rounded;
  }

  factory SaleResponse.fromJson(Map<String, dynamic> json) {
    return SaleResponse(
      id: json['id'] as int,
      invoiceNumber: json['invoiceNumber'] as String?,
      status: json['status'] as String? ?? '',
      grandTotal: (json['grandTotal'] as num?)?.toDouble() ?? 0,
      paidAmount: (json['paidAmount'] as num?)?.toDouble() ?? 0,
      customerId: (json['customerId'] as num?)?.toInt(),
      customerName: json['customerName'] as String?,
      cashierName: json['cashierName'] as String?,
      createdAt: json['createdAt'] as String?,
      currency: json['currency'] as String?,
      payments:
          (json['payments'] as List<dynamic>?)
              ?.map((e) => PaymentSummary.fromJson(e as Map<String, dynamic>))
              .toList() ??
          [],
      tableId: (json['tableId'] as num?)?.toInt(),
      tableNumber: json['tableNumber'] as String?,
      creditDueAt: json['creditDueAt'] as String?,
      creditExpiresAt: json['creditExpiresAt'] as String?,
      creditStatus: json['creditStatus'] as String?,
      billNumber: json['billNumber'] as String?,
      combinedBillNumber: json['combinedBillNumber'] as String?,
      redeemedRewardId: (json['redeemedRewardId'] as num?)?.toInt(),
      redeemedRewardName: json['redeemedRewardName'] as String?,
      pointsRedeemed: (json['pointsRedeemed'] as num?)?.toInt() ?? 0,
      pointsEarned: (json['pointsEarned'] as num?)?.toInt() ?? 0,
      customerLoyaltyPoints: (json['customerLoyaltyPoints'] as num?)?.toInt(),
    );
  }
}

class PaymentSummary {
  final int? id;
  final String method;
  final double amount;
  final String status;

  PaymentSummary({
    this.id,
    required this.method,
    required this.amount,
    required this.status,
  });

  factory PaymentSummary.fromJson(Map<String, dynamic> json) {
    return PaymentSummary(
      id: json['id'] as int?,
      method: json['method'] as String? ?? '',
      amount: (json['amount'] as num?)?.toDouble() ?? 0,
      status: json['status'] as String? ?? '',
    );
  }
}

class SaleService {
  final ApiService _api;

  SaleService(this._api);

  Future<List<PaymentMethodDto>> getPaymentMethods() async {
    try {
      final data = await _api.get<List<dynamic>>(
        '/api/settings/payment-methods',
      );
      return data
          .map((e) => PaymentMethodDto.fromJson(e as Map<String, dynamic>))
          .toList();
    } catch (e) {
      debugPrint('Failed to fetch payment methods: $e');
      return _fallbackMethods();
    }
  }

  Future<SaleResponse> createSale(Map<String, dynamic> request) async {
    final data =
        await _api.post('/api/pos/sales', data: request)
            as Map<String, dynamic>;
    return SaleResponse.fromJson(data);
  }

  /// Updates an existing (unpaid) sale's lines/discount/etc. in place —
  /// `PUT /api/pos/sales/{saleId}`. Used to sync a resumed held ticket's
  /// cart back onto its own Sale row before paying it directly, instead of
  /// creating a second Sale for the same order (see payment_screen.dart's
  /// `_submitSaleToBackend`/`_submitCreditSale`). The backend refuses an edit
  /// once payment has started or the sale is PAID/VOID/CREDIT/refunded.
  Future<SaleResponse> updateSale(
    int saleId,
    Map<String, dynamic> request,
  ) async {
    final data =
        await _api.put('/api/pos/sales/$saleId', data: request)
            as Map<String, dynamic>;
    return SaleResponse.fromJson(data);
  }

  Future<SaleResponse> paySale(
    int saleId,
    List<Map<String, dynamic>> payments,
  ) async {
    final data =
        await _api.post(
              '/api/pos/sales/$saleId/pay',
              data: {'payments': payments},
            )
            as Map<String, dynamic>;
    return SaleResponse.fromJson(data);
  }

  /// Combined bill view for [billNumber] (e.g. "BILL-2026-00012") — `GET
  /// /api/pos/sales/bill/$billNumber`. A table's "Pay Bill"/credit settlement
  /// stamps every Sale it covered with one shared number, and the Receipts
  /// list otherwise shows those as separate TKT rows; this aggregates them
  /// back into the one combined view they were shown as right after paying —
  /// see SaleService#getBillByNumber (backend).
  Future<BillDetailResponse> getBillByNumber(String billNumber) async {
    final data =
        await _api.get('/api/pos/sales/bill/$billNumber')
            as Map<String, dynamic>;
    return BillDetailResponse.fromJson(data);
  }

  /// Combined multi-table bill view for [combinedBillNumber] (e.g.
  /// "CBILL-2026-00048") — `GET /api/pos/sales/combined-bill/
  /// $combinedBillNumber`. [getBillByNumber]'s counterpart for a bill that
  /// covered more than one table; the response's `tableSections` keeps each
  /// table's items distinct instead of flattening them together.
  Future<BillDetailResponse> getCombinedBillByNumber(
    String combinedBillNumber,
  ) async {
    final data =
        await _api.get('/api/pos/sales/combined-bill/$combinedBillNumber')
            as Map<String, dynamic>;
    return BillDetailResponse.fromJson(data);
  }

  Future<SaleResponse> getSale(int saleId) async {
    final data =
        await _api.get('/api/pos/sales/$saleId') as Map<String, dynamic>;
    return SaleResponse.fromJson(data);
  }

  Future<Map<String, dynamic>> getReceipt(int saleId) async {
    return await _api.get('/api/pos/sales/$saleId/receipt')
        as Map<String, dynamic>;
  }

  /// Accepts a customer/waiter-submitted order — `POST
  /// /api/pos/sales/{id}/accept`. SUBMITTED -> ACCEPTED; the sale's
  /// `status` (HOLD), table, and dining session are untouched — this is a
  /// pure review step on top of the existing held-ticket. Backend rejects
  /// (400) an order that isn't currently SUBMITTED, e.g. a second attempt
  /// to accept the same order.
  Future<SaleResponse> acceptOrder(int saleId) async {
    final data =
        await _api.post('/api/pos/sales/$saleId/accept')
            as Map<String, dynamic>;
    return SaleResponse.fromJson(data);
  }

  /// Rejects a customer/waiter-submitted order — `POST
  /// /api/pos/sales/{id}/reject`. SUBMITTED -> REJECTED. Same
  /// not-currently-SUBMITTED guard as [acceptOrder].
  Future<SaleResponse> rejectOrder(int saleId) async {
    final data =
        await _api.post('/api/pos/sales/$saleId/reject')
            as Map<String, dynamic>;
    return SaleResponse.fromJson(data);
  }

  /// Sends a single walk-in/individual ticket to the kitchen —
  /// `POST /api/pos/sales/{id}/kitchen-ticket` (see `KitchenTicketService
  /// #create` on the backend). The dining-session counterpart to this is
  /// `DiningSessionService#sendToKitchen`, which sends every unsent order in
  /// a table's session at once; this sends just the one sale, for a ticket
  /// held with no table selected (so it never joined a session). Throws
  /// [ApiException] if a kitchen ticket already exists for this sale, the
  /// sale has no lines, or it's still awaiting accept/reject.
  Future<String?> sendToKitchen(int saleId) async {
    final data =
        await _api.post('/api/pos/sales/$saleId/kitchen-ticket')
            as Map<String, dynamic>;
    return data['status'] as String?;
  }

  /// The kitchen ticket status for [saleId] — `WAITING`, `COOKING`,
  /// `FINISHED`, `CANCELLED`, or null if no kitchen ticket has been created
  /// for this sale yet (not yet accepted, or a walk-in POS sale that was
  /// never sent to the kitchen). `GET /api/pos/sales/{id}/kitchen-ticket`.
  Future<String?> getKitchenTicketStatus(int saleId) async {
    // A sale with no kitchen ticket yet comes back as an empty body
    // (`Content-Length: 0`, no body at all) rather than a JSON `null` —
    // Dio's transformer then hands back an empty string, not `null`, so
    // this checks the runtime type instead of casting straight to
    // `Map<String, dynamic>?` (which throws on that empty-string case).
    final data = await _api.get<dynamic>(
      '/api/pos/sales/$saleId/kitchen-ticket',
    );
    if (data is! Map<String, dynamic>) return null;
    return data['status'] as String?;
  }

  /// Every still-SUBMITTED order, in the same wire shape as a live
  /// `/ws/qr-orders` NEW_ORDER event — the catch-up counterpart to that feed
  /// for a POS terminal that was closed or offline when an order actually
  /// came in. See `order_notifications_provider.dart`, which calls this
  /// once the socket (re)connects.
  Future<List<Map<String, dynamic>>> getPendingReviewNotifications() async {
    final data = await _api.get<List<dynamic>>(
      '/api/pos/sales/pending-review-notifications',
    );
    return data.cast<Map<String, dynamic>>();
  }

  /// [page]/[size]: the receipts screen's own current-shift list loads a
  /// small first page and fetches more as it scrolls. Omit both for the
  /// WHOLE shift in one call, exactly as before — used whenever the list
  /// must be searched/filtered client-side over every sale, not just the
  /// pages loaded so far.
  Future<List<SaleResponse>> getActiveShiftSales({
    String status = 'PAID',
    int? page,
    int? size,
  }) async {
    final data = await _api.get<List<dynamic>>(
      '/api/pos/sales/active-shift',
      queryParameters: {
        'status': status,
        if (page != null) 'page': page,
        if (size != null) 'size': size,
      },
    );
    return data
        .cast<Map<String, dynamic>>()
        .map(SaleResponse.fromJson)
        .toList();
  }

  Future<SaleResponse> refundSale(
    int saleId, {
    required double amount,
    required String method,
    String? reason,
    String? managerEmail,
    String? managerPassword,
  }) async {
    final data =
        await _api.post(
              '/api/pos/sales/$saleId/refund',
              data: {
                'amount': amount,
                'method': method,
                if (reason != null && reason.isNotEmpty) 'reason': reason,
                if (managerEmail != null && managerEmail.isNotEmpty)
                  'managerEmail': managerEmail,
                if (managerPassword != null && managerPassword.isNotEmpty)
                  'managerPassword': managerPassword,
              },
            )
            as Map<String, dynamic>;
    return SaleResponse.fromJson(data);
  }

  /// Converts an existing (unpaid/partially-paid) sale into a credit/
  /// "pay later" sale — the checkout-time counterpart to
  /// [repayCreditSale] below (which pays one down later). `dueDate`/
  /// `expiresAt` are sent as plain `YYYY-MM-DD` local calendar dates (not
  /// UTC instants) via [_isoDate] — if omitted, the backend falls back to
  /// its own term-days-from-payment-terms default.
  /// Reverses a mistaken void/delete — `POST /api/pos/sales/{id}/restore`.
  /// Requires a manager's own credentials, same step-up-approval shape as
  /// [refundSale]'s `managerEmail`/`managerPassword` — see
  /// `SaleService#restore`'s doc comment (backend) for why.
  Future<SaleResponse> restoreSale(
    int saleId, {
    required String managerEmail,
    required String managerPassword,
  }) async {
    final data =
        await _api.post(
              '/api/pos/sales/$saleId/restore',
              data: {
                'managerEmail': managerEmail,
                'managerPassword': managerPassword,
              },
            )
            as Map<String, dynamic>;
    return SaleResponse.fromJson(data);
  }

  Future<SaleResponse> creditSale(
    int saleId, {
    DateTime? dueDate,
    DateTime? expiresAt,
    String? notes,
  }) async {
    final data =
        await _api.post(
              '/api/pos/sales/$saleId/credit',
              data: {
                if (dueDate != null) 'dueDate': _isoDate(dueDate),
                if (expiresAt != null) 'expiresAt': _isoDate(expiresAt),
                if (notes != null && notes.isNotEmpty) 'notes': notes,
              },
            )
            as Map<String, dynamic>;
    return SaleResponse.fromJson(data);
  }

  String _isoDate(DateTime d) =>
      '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

  /// Records a payment against an existing credit/pay-later sale. The
  /// backend rejects `amount` greater than the remaining balance and locks
  /// the row for the request's duration, so concurrent repayments can never
  /// together overpay — the client does not re-derive or double-check that
  /// invariant itself, matching source's "don't duplicate payment
  /// calculations" intent.
  Future<SaleResponse> repayCreditSale(
    int saleId, {
    required double amount,
    required String method,
    String? notes,
  }) async {
    final data =
        await _api.post(
              '/api/pos/sales/$saleId/repayments',
              data: {
                'amount': amount,
                'method': method,
                if (notes != null && notes.isNotEmpty) 'notes': notes,
              },
            )
            as Map<String, dynamic>;
    return SaleResponse.fromJson(data);
  }

  /// [dateFrom]/[dateTo]: passed straight through as `Instant` query params
  /// to the backend's `SaleRepository#findFiltered` (`createdAt >= dateFrom
  /// AND createdAt < dateTo` — [dateTo] is exclusive), so callers filtering
  /// by a single calendar day should pass that day's local midnight and the
  /// NEXT day's local midnight, both converted to UTC (see
  /// `receipts_screen.dart`'s `initialDate`/`_filterDate`, ported from
  /// `frontend-flutter-pos`'s own copy of this method).
  Future<List<SaleResponse>> listSales({
    String? query,
    String? status,
    DateTime? dateFrom,
    DateTime? dateTo,
  }) async {
    final data = await _api.get<List<dynamic>>(
      '/api/pos/sales',
      queryParameters: {
        if (query != null && query.isNotEmpty) 'query': query,
        if (status != null && status.isNotEmpty) 'status': status,
        if (dateFrom != null) 'dateFrom': dateFrom.toUtc().toIso8601String(),
        if (dateTo != null) 'dateTo': dateTo.toUtc().toIso8601String(),
      },
    );
    return data
        .cast<Map<String, dynamic>>()
        .map(SaleResponse.fromJson)
        .toList();
  }

  List<PaymentMethodDto> _fallbackMethods() {
    return [
      PaymentMethodDto(
        id: 1,
        code: 'CASH',
        name: 'Cash',
        isCash: true,
        active: true,
      ),
      PaymentMethodDto(
        id: 2,
        code: 'CARD',
        name: 'Card',
        isCash: false,
        active: true,
      ),
      PaymentMethodDto(
        id: 3,
        code: 'ABA',
        name: 'ABA Pay',
        isCash: false,
        active: true,
      ),
      PaymentMethodDto(
        id: 4,
        code: 'KHQR',
        name: 'KHQR',
        isCash: false,
        active: true,
      ),
      PaymentMethodDto(
        id: 5,
        code: 'BANK_TRANSFER',
        name: 'Bank Transfer',
        isCash: false,
        active: true,
      ),
      PaymentMethodDto(
        id: 6,
        code: 'WING',
        name: 'Wing',
        isCash: false,
        active: true,
      ),
      PaymentMethodDto(
        id: 7,
        code: 'ACLEDA',
        name: 'ACLEDA Bank',
        isCash: false,
        active: true,
      ),
      PaymentMethodDto(
        id: 8,
        code: 'CHECK',
        name: 'Check',
        isCash: false,
        active: true,
      ),
    ];
  }
}

final saleServiceProvider = Provider<SaleService>((ref) {
  return SaleService(ref.watch(apiServiceProvider));
});

final paymentMethodsProvider = FutureProvider<List<PaymentMethodDto>>((ref) {
  return ref.watch(saleServiceProvider).getPaymentMethods();
});
