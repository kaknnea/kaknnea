import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/receipt_models.dart';
import '../services/sale_service.dart';

class ReceiptState {
  const ReceiptState({
    required this.loading,
    required this.sales,
    this.selectedReceipt,
    this.error,
    this.statusFilter,
    this.searchQuery,
  });

  final bool loading;
  final List<SaleResponse> sales;
  final ReceiptResponse? selectedReceipt;
  final String? error;
  final String? statusFilter;
  final String? searchQuery;

  factory ReceiptState.initial() =>
      const ReceiptState(loading: false, sales: []);

  /// Filtered sales list based on status and search query.
  List<SaleResponse> get filteredSales {
    var result = sales;
    if (statusFilter != null && statusFilter!.isNotEmpty) {
      result = result.where((s) => s.status == statusFilter).toList();
    }
    if (searchQuery != null && searchQuery!.isNotEmpty) {
      final q = searchQuery!.toLowerCase();
      result = result.where((s) {
        if (s.invoiceNumber?.toLowerCase().contains(q) ?? false) return true;
        if (s.customerName?.toLowerCase().contains(q) ?? false) return true;
        if (s.id.toString().contains(q)) return true;
        return false;
      }).toList();
    }
    return result;
  }

  ReceiptState copyWith({
    bool? loading,
    List<SaleResponse>? sales,
    ReceiptResponse? selectedReceipt,
    String? error,
    String? statusFilter,
    String? searchQuery,
    bool clearSelectedReceipt = false,
    bool clearError = false,
    bool clearStatusFilter = false,
  }) {
    return ReceiptState(
      loading: loading ?? this.loading,
      sales: sales ?? this.sales,
      selectedReceipt:
          clearSelectedReceipt ? null : selectedReceipt ?? this.selectedReceipt,
      error: clearError ? null : error ?? this.error,
      statusFilter: clearStatusFilter ? null : statusFilter ?? this.statusFilter,
      searchQuery: searchQuery ?? this.searchQuery,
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

  Future<void> loadAllSales({String? status}) async {
    state = state.copyWith(loading: true, clearError: true);
    try {
      final sales = await _service.listSales(status: status);
      state = state.copyWith(
        loading: false,
        sales: sales,
        statusFilter: status,
        clearStatusFilter: status == null,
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
    state = state.copyWith(searchQuery: query.isEmpty ? null : query);
  }

  void setStatusFilter(String? status) {
    state = state.copyWith(statusFilter: status, clearStatusFilter: status == null);
  }

  Future<void> loadReceipt(int saleId) async {
    state = state.copyWith(loading: true, clearError: true);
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
}

final receiptProvider =
    StateNotifierProvider<ReceiptNotifier, ReceiptState>((ref) {
  return ReceiptNotifier(ref.watch(saleServiceProvider));
});
