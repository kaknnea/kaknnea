import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../services/sale_service.dart';

class ReceiptState {
  const ReceiptState({
    required this.loading,
    required this.sales,
    this.selectedReceipt,
    this.error,
  });

  final bool loading;
  final List<SaleResponse> sales;
  final Map<String, dynamic>? selectedReceipt;
  final String? error;

  factory ReceiptState.initial() =>
      const ReceiptState(loading: false, sales: []);

  ReceiptState copyWith({
    bool? loading,
    List<SaleResponse>? sales,
    Map<String, dynamic>? selectedReceipt,
    String? error,
    bool clearSelectedReceipt = false,
    bool clearError = false,
  }) {
    return ReceiptState(
      loading: loading ?? this.loading,
      sales: sales ?? this.sales,
      selectedReceipt: clearSelectedReceipt
          ? null
          : selectedReceipt ?? this.selectedReceipt,
      error: clearError ? null : error ?? this.error,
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

  Future<void> loadReceipt(int saleId) async {
    state = state.copyWith(loading: true, clearError: true);
    try {
      final receipt = await _service.getReceipt(saleId);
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
