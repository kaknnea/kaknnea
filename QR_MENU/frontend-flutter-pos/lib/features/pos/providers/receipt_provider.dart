import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/dining_session_models.dart';
import '../models/receipt_models.dart';
import '../services/sale_service.dart';

/// Which shape the Receipts list/search renders in — every individual
/// ticket (the long-standing default), one row per shared bill number, or
/// one row per shared COMBINED (multi-table) bill number. Purely a display
/// grouping: switching modes never changes what's fetched or which sales
/// exist, only how [ReceiptState.filteredSales] gets presented — see
/// [ReceiptState.bills]/[ReceiptState.combinedBills].
enum ReceiptViewMode { ticket, bill, combinedBill }

/// One row in [ReceiptViewMode.bill] — every [SaleResponse] sharing a
/// `billNumber`, combined into a single summary. Built entirely from the
/// already-fetched sales list (same data [ReceiptViewMode.ticket] already
/// has, no extra round-trip) — tapping one fetches the authoritative
/// itemized breakdown via [ReceiptNotifier.loadBill], the same way tapping
/// a ticket fetches its own full receipt via [ReceiptNotifier.loadReceipt].
class BillSummary {
  const BillSummary({
    required this.billNumber,
    required this.grandTotal,
    required this.ticketCount,
    this.currency,
    this.latestCreatedAt,
    this.status,
    this.tableNumber,
  });

  final String billNumber;
  final double grandTotal;
  final int ticketCount;
  final String? currency;
  final String? latestCreatedAt;
  final String? tableNumber;

  /// "PAID" or "CREDIT" — derived from whichever status the underlying
  /// sales carry. A bill is settled via one "Pay Bill" or one credit call,
  /// never a mix of both (see `SaleService#getBillByNumber`'s doc comment
  /// on the backend), so this is unambiguous in practice.
  final String? status;
}

/// One row in [ReceiptViewMode.combinedBill] — every [SaleResponse] sharing
/// a `combinedBillNumber` (i.e. every table's sales from one combined
/// "Pay Bill" that covered more than one table), combined into a single
/// summary. Same derivation as [BillSummary], just grouped by the other
/// shared number — see [ReceiptState.combinedBills].
class CombinedBillSummary {
  const CombinedBillSummary({
    required this.combinedBillNumber,
    required this.grandTotal,
    required this.tableCount,
    required this.ticketCount,
    this.currency,
    this.latestCreatedAt,
    this.status,
  });

  final String combinedBillNumber;
  final double grandTotal;

  /// Number of distinct tables this combined bill covered — always 2+ in
  /// practice (a single-table settlement never gets a combinedBillNumber).
  final int tableCount;
  final int ticketCount;
  final String? currency;
  final String? latestCreatedAt;
  final String? status;
}

/// The "Refunded" filter/chip represents a family of two real backend
/// statuses — REFUNDED and PARTIALLY_REFUNDED both mean "some refund has
/// happened on this sale" (see SaleService.refund(), which accepts either
/// as a valid starting state) — not a single literal `Sale.status` value.
bool saleMatchesStatusFilter(String saleStatus, String filterStatus) {
  if (filterStatus == 'REFUNDED') {
    return saleStatus == 'REFUNDED' || saleStatus == 'PARTIALLY_REFUNDED';
  }
  return saleStatus == filterStatus;
}

/// The backend's `GET /api/pos/sales?status=` query param only accepts one
/// literal status, so it can't express the REFUNDED filter's two-status
/// family — in that case the fetch is left unfiltered (`null`) and
/// [saleMatchesStatusFilter] does the narrowing client-side instead. PAID
/// and VOID map to themselves unchanged, keeping their existing
/// server-side narrowing.
String? backendStatusQueryFor(String? filterStatus) =>
    filterStatus == 'REFUNDED' ? null : filterStatus;

class ReceiptState {
  const ReceiptState({
    required this.loading,
    required this.sales,
    this.selectedReceipt,
    this.error,
    this.statusFilter,
    this.searchQuery,
    this.viewMode = ReceiptViewMode.ticket,
    this.selectedBill,
  });

  final bool loading;
  final List<SaleResponse> sales;
  final ReceiptResponse? selectedReceipt;
  final String? error;
  final String? statusFilter;
  final String? searchQuery;
  final ReceiptViewMode viewMode;
  final BillDetailResponse? selectedBill;

  factory ReceiptState.initial() =>
      const ReceiptState(loading: false, sales: []);

  /// Filtered sales list based on status and search query.
  List<SaleResponse> get filteredSales {
    Iterable<SaleResponse> result = sales;

    final status = statusFilter?.trim();
    if (status != null && status.isNotEmpty) {
      result = result.where((sale) => saleMatchesStatusFilter(sale.status, status));
    }

    final query = searchQuery?.trim().toLowerCase();
    if (query != null && query.isNotEmpty) {
      result = result.where((sale) {
        final invoice = sale.invoiceNumber?.toLowerCase() ?? '';
        final billNumber = sale.billNumber?.toLowerCase() ?? '';
        final combinedBillNumber = sale.combinedBillNumber?.toLowerCase() ?? '';
        final customer = sale.customerName?.toLowerCase() ?? '';
        final id = sale.id.toString();

        return invoice.contains(query) ||
            billNumber.contains(query) ||
            combinedBillNumber.contains(query) ||
            customer.contains(query) ||
            id.contains(query);
      });
    }

    return result.toList();
  }

  /// [ReceiptViewMode.bill] rows — [filteredSales] grouped by `billNumber`,
  /// one summary per shared bill, in the same order their first ticket
  /// appears in [filteredSales]. A sale with no `billNumber` (a walk-in, or
  /// a single ticket paid on its own — never part of a "Pay Bill") has
  /// nothing to group into and is simply not represented here; the ticket
  /// list is still the complete record for those.
  List<BillSummary> get bills {
    final byNumber = <String, List<SaleResponse>>{};
    for (final sale in filteredSales) {
      final billNumber = sale.billNumber;
      if (billNumber == null || billNumber.isEmpty) continue;
      (byNumber[billNumber] ??= []).add(sale);
    }
    return byNumber.entries.map((entry) {
      final salesForBill = entry.value;
      final total = salesForBill.fold<double>(0, (sum, s) => sum + s.grandTotal);
      // Sales are fetched newest-first, so the first one in each group is
      // already the most recent — no separate date comparison needed.
      final latest = salesForBill.first;
      return BillSummary(
        billNumber: entry.key,
        grandTotal: total,
        ticketCount: salesForBill.length,
        currency: latest.currency,
        latestCreatedAt: latest.createdAt,
        status: latest.status,
        tableNumber: latest.tableNumber,
      );
    }).toList();
  }

  /// [ReceiptViewMode.combinedBill] rows — [filteredSales] grouped by
  /// `combinedBillNumber`, one summary per shared combined bill. A sale
  /// with no `combinedBillNumber` (paid alone, or as part of a
  /// single-table bill) has nothing to group into and is simply not
  /// represented here — see [bills] for that case.
  List<CombinedBillSummary> get combinedBills {
    final byNumber = <String, List<SaleResponse>>{};
    for (final sale in filteredSales) {
      final combinedBillNumber = sale.combinedBillNumber;
      if (combinedBillNumber == null || combinedBillNumber.isEmpty) continue;
      (byNumber[combinedBillNumber] ??= []).add(sale);
    }
    return byNumber.entries.map((entry) {
      final salesForBill = entry.value;
      final total = salesForBill.fold<double>(0, (sum, s) => sum + s.grandTotal);
      final latest = salesForBill.first;
      final tableCount =
          salesForBill.map((s) => s.tableNumber).whereType<String>().toSet().length;
      return CombinedBillSummary(
        combinedBillNumber: entry.key,
        grandTotal: total,
        tableCount: tableCount,
        ticketCount: salesForBill.length,
        currency: latest.currency,
        latestCreatedAt: latest.createdAt,
        status: latest.status,
      );
    }).toList();
  }

  ReceiptState copyWith({
    bool? loading,
    List<SaleResponse>? sales,
    ReceiptResponse? selectedReceipt,
    String? error,
    String? statusFilter,
    String? searchQuery,
    ReceiptViewMode? viewMode,
    BillDetailResponse? selectedBill,
    bool clearSelectedReceipt = false,
    bool clearError = false,
    bool clearStatusFilter = false,
    bool clearSearchQuery = false,
    bool clearSelectedBill = false,
  }) {
    return ReceiptState(
      loading: loading ?? this.loading,
      sales: sales ?? this.sales,
      selectedReceipt:
          clearSelectedReceipt ? null : selectedReceipt ?? this.selectedReceipt,
      error: clearError ? null : error ?? this.error,
      statusFilter:
          clearStatusFilter ? null : statusFilter ?? this.statusFilter,
      searchQuery: clearSearchQuery ? null : searchQuery ?? this.searchQuery,
      viewMode: viewMode ?? this.viewMode,
      selectedBill: clearSelectedBill ? null : selectedBill ?? this.selectedBill,
    );
  }
}

class ReceiptNotifier extends StateNotifier<ReceiptState> {
  ReceiptNotifier(this._service) : super(ReceiptState.initial());

  final SaleService _service;

  Future<void> loadActiveShiftSales() async {
    state = state.copyWith(loading: true, clearError: true);
    try {
      final sales = await _service.getActiveShiftSales();
      state = state.copyWith(
        loading: false,
        sales: sales,
        clearSelectedReceipt: sales.isEmpty,
      );
    } catch (e) {
      state = state.copyWith(
        loading: false,
        error: e.toString(),
        clearSelectedReceipt: true,
      );
    }
  }

  /// [status] is the backend query param to request (already resolved via
  /// [backendStatusQueryFor] by the caller) — it intentionally does NOT
  /// also set `state.statusFilter`. Those used to be coupled, which broke
  /// once the REFUNDED chip needed to fetch unfiltered (status: null)
  /// while still keeping "REFUNDED" as the active chip selection; the chip
  /// selection is owned exclusively by [setStatusFilter] now.
  Future<void> loadAllSales({String? status}) async {
    state = state.copyWith(loading: true, clearError: true);
    try {
      final sales = await _service.listSales(status: status);
      state = state.copyWith(
        loading: false,
        sales: sales,
        clearSelectedReceipt: sales.isEmpty,
      );
    } catch (e) {
      state = state.copyWith(
        loading: false,
        error: e.toString(),
        clearSelectedReceipt: true,
      );
    }
  }

  void setSearchQuery(String query) {
    final value = query.trim();

    state = state.copyWith(
      searchQuery: value.isEmpty ? null : value,
      clearSearchQuery: value.isEmpty,
    );
  }

  void setStatusFilter(String? status) {
    state =
        state.copyWith(statusFilter: status, clearStatusFilter: status == null);
  }

  /// Switches which shape the list renders in ([ReceiptViewMode.ticket] vs
  /// [ReceiptViewMode.bill] vs [ReceiptViewMode.combinedBill]) — clears
  /// whichever detail pane belongs to the OTHER shape, since a selection
  /// made in one shape has no counterpart selection in another.
  /// [ReceiptViewMode.bill] and [ReceiptViewMode.combinedBill] share
  /// [ReceiptState.selectedBill] (both fetch the same [BillDetailResponse]
  /// shape — see [loadBill]/[loadCombinedBill]), so switching between just
  /// those two leaves it as-is until the next row tap replaces it.
  void setViewMode(ReceiptViewMode mode) {
    state = state.copyWith(
      viewMode: mode,
      clearSelectedReceipt: mode != ReceiptViewMode.ticket,
      clearSelectedBill: mode == ReceiptViewMode.ticket,
    );
  }

  Future<void> loadReceipt(int saleId) async {
    state = state.copyWith(loading: true, clearError: true, clearSelectedBill: true);
    try {
      final raw = await _service.getReceipt(saleId);
      final receipt = ReceiptResponse.fromJson(raw);
      state = state.copyWith(loading: false, selectedReceipt: receipt);
    } catch (e) {
      state = state.copyWith(
        loading: false,
        error: e.toString(),
        clearSelectedReceipt: true,
      );
    }
  }

  /// Fetches the combined, itemized view of every ticket a "Pay Bill"/
  /// credit settlement stamped with [billNumber] — `GET
  /// /api/pos/sales/bill/{billNumber}` (see SaleService#getBillByNumber,
  /// backend). This is the authoritative source for the [BillSummary] row
  /// tapped to trigger it: [ReceiptState.bills] is built client-side from
  /// already-fetched sales and only has totals/counts, never the actual
  /// line items, so this call is what makes the combined bill actually
  /// viewable/printable again after settlement — not just labeled.
  Future<void> loadBill(String billNumber) async {
    state = state.copyWith(loading: true, clearError: true, clearSelectedReceipt: true);
    try {
      final bill = await _service.getBillByNumber(billNumber);
      state = state.copyWith(loading: false, selectedBill: bill);
    } catch (e) {
      state = state.copyWith(
        loading: false,
        error: e.toString(),
        clearSelectedBill: true,
      );
    }
  }

  /// [ReceiptViewMode.combinedBill] counterpart to [loadBill] — fetches the
  /// combined multi-table view via `GET
  /// /api/pos/sales/combined-bill/{combinedBillNumber}` (see
  /// SaleService#getCombinedBillByNumber, backend), whose
  /// [BillDetailResponse.tableSections] keeps each table's items distinct
  /// instead of flattening them together.
  Future<void> loadCombinedBill(String combinedBillNumber) async {
    state = state.copyWith(loading: true, clearError: true, clearSelectedReceipt: true);
    try {
      final bill = await _service.getCombinedBillByNumber(combinedBillNumber);
      state = state.copyWith(loading: false, selectedBill: bill);
    } catch (e) {
      state = state.copyWith(
        loading: false,
        error: e.toString(),
        clearSelectedBill: true,
      );
    }
  }
}

final receiptProvider =
    StateNotifierProvider<ReceiptNotifier, ReceiptState>((ref) {
  return ReceiptNotifier(ref.watch(saleServiceProvider));
});
