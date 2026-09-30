import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:printing/printing.dart';

import '../../../core/config/currency_utils.dart';
import '../../../core/config/pos_theme.dart';
import '../../../core/providers/khr_usd_exchange_rate_provider.dart';
import '../../../core/providers/language_provider.dart';
import '../../../core/services/printing/print_typography.dart';
import '../../../core/utils/bounded_concurrency.dart';
import '../../../core/utils/l10n_extensions.dart';
import '../../../core/utils/receipt_date_format.dart';
import '../../../core/widgets/admin_list_skeleton.dart';
import '../../../core/widgets/print_font_scale_control.dart';
import '../../../l10n/generated/app_localizations.dart';
import '../models/cart_models.dart';
import '../models/dining_session_models.dart';
import '../models/receipt_models.dart';
import '../providers/receipt_provider.dart';
import '../services/print_service.dart';
import '../services/printing/printer_profile.dart';
import '../services/printing/receipt_bitmap_renderer.dart';
import '../services/printing/receipt_layout_spec.dart';
import '../services/printing/receipt_view_model.dart';
import '../services/printing/thermal_printer_service.dart';
import '../services/sale_service.dart';
import '../utils/credit_status.dart';
import '../widgets/credit_repayment_dialog.dart';
import '../widgets/receipt_paper_view.dart';

/// Progress shown while "Print All" is preparing (fetching full receipt
/// detail per sale) or printing (building/emitting the batch print job).
class _PrintAllProgress {
  const _PrintAllProgress(this.done, this.total, this.stage);
  final int done;
  final int total;
  final String stage;
}

/// MOBILE UI REIMPLEMENT of `frontend-flutter-pos/lib/features/pos/
/// screens/receipts_screen.dart`. Source is a responsive split-pane
/// (list | detail, side-by-side above a 900px width breakpoint, stacked
/// below it) with no push navigation for the detail at all — on a phone
/// that breakpoint is never crossed, so this port replaces the stacked
/// pane with a real push: tapping a sale card navigates to a full-screen
/// `_ReceiptDetailScreen` instead of squeezing the receipt into half the
/// remaining vertical space beneath the list.
///
/// Search/status-filter/shift-vs-all-sales toggle, `saleMatchesStatusFilter`
/// / `backendStatusQueryFor`, the status color/icon/label mapping, and the
/// Refund button's exact status gating (`PAID`/`PARTIALLY_REFUNDED` only)
/// are all COPY/ADAPT NEARLY EXACTLY.
///
/// Print One / Save PDF added Day 13, once `print_service.dart` existed —
/// `_printOne` mirrors source's fetch-then-print split (a load failure
/// gets its own message, distinct from a printer failure) and `_savePdf`
/// mirrors source's `buildReceiptPdf` + `Printing.sharePdf` exactly.
///
/// **Print All** — dropped in that earlier pass, now added: every sale
/// matching the screen's CURRENT filters (`state.filteredSales`, already
/// unbounded — this screen's list endpoints have no pagination to walk),
/// not just what's on screen. Fetches full detail per sale (bounded
/// concurrency via `mapBounded`), then emits ONE PDF job (pdfDriver) or ONE
/// connect/print/disconnect batch (thermal) — never one job/connection per
/// receipt. Mirrors source's `_printAllReceipts` exactly (see
/// `frontend-flutter-pos/lib/features/pos/screens/receipts_screen.dart`).
///
/// Still DROPPED: **Send by Email** (source's own version is a
/// non-functional stub — no real email API call is wired up there either
/// — reproducing a fake "sent" toast has no value). Refund never depended
/// on printing (a plain `SaleService.refundSale` call, ported Day 11).
class ReceiptsScreen extends ConsumerStatefulWidget {
  /// When set, opens straight into that single calendar day's sales (see
  /// [ReceiptNotifier.loadSalesForDate]) instead of the current shift —
  /// used when drilling into a Sales Summary "Daily Breakdown" row. Ported
  /// from `frontend-flutter-pos`'s own `initialDate`.
  final DateTime? initialDate;
  const ReceiptsScreen({super.key, this.initialDate});

  @override
  ConsumerState<ReceiptsScreen> createState() => _ReceiptsScreenState();
}

class _ReceiptsScreenState extends ConsumerState<ReceiptsScreen> {
  final TextEditingController _searchCtl = TextEditingController();
  final ScrollController _listScrollCtl = ScrollController();
  bool _showAllSales = false;

  /// Set from [ReceiptsScreen.initialDate] — while non-null, [_refresh] and
  /// the AppBar title reflect that this is a single day's drill-down, not
  /// the current shift or the (unfiltered) "All" toggle. Cleared if the
  /// cashier explicitly switches the Shift/All segmented control, since
  /// that's an explicit request to leave the date-filtered view.
  DateTime? _filterDate;

  /// Tracks [ReceiptState.sales]' length across builds so
  /// [_loadMoreReceiptsIfShort] fires only when a page actually arrived (or
  /// a search/filter/refresh replaced the list), not on every rebuild —
  /// same reasoning as `ProductGrid.didUpdateWidget`'s own guard.
  int _lastReceiptCount = -1;
  static const List<String?> _statusFilters = [
    null,
    'PAID',
    'VOID',
    'REFUNDED',
  ];

  /// Sale ids with an in-flight "Print One" — disables that row's button
  /// and prevents a repeated tap from firing a second print job.
  final Set<int> _printingIds = {};

  /// Bill numbers / combined-bill numbers with an in-flight "Print One" —
  /// same purpose as [_printingIds], keyed by the shared number instead.
  final Set<String> _printingBillNumbers = {};
  final Set<String> _printingCombinedBillNumbers = {};

  /// True while "Print All" is running (fetching details, building the
  /// batch job, or printing) — disables the Print All button itself.
  bool _printAllRunning = false;

  @override
  void initState() {
    super.initState();
    _filterDate = widget.initialDate;
    _listScrollCtl.addListener(_onReceiptListScroll);
    Future.microtask(() {
      if (_filterDate != null) {
        ref.read(receiptProvider.notifier).loadSalesForDate(_filterDate!);
      } else {
        ref.read(receiptProvider.notifier).loadActiveShiftSales(paged: true);
      }
    });
  }

  /// Triggers `loadMoreActiveShiftSales` when scrolled within 200px of the
  /// bottom — same trigger/threshold as `ProductGrid`'s own scroll-to-load
  /// (see product_grid.dart). Only meaningful for the current-shift ticket
  /// list: "Show All Sales" and the bill/combined-bill groupings aren't
  /// paged (see `ReceiptNotifier.loadActiveShiftSales`'s doc comment).
  void _onReceiptListScroll() {
    if (_showAllSales || !_listScrollCtl.hasClients) return;
    final state = ref.read(receiptProvider);
    if (state.viewMode != ReceiptViewMode.ticket) return;
    final maxScroll = _listScrollCtl.position.maxScrollExtent;
    final currentScroll = _listScrollCtl.position.pixels;
    if (currentScroll >= maxScroll - 200 &&
        state.hasMore &&
        !state.isLoadingMore) {
      ref.read(receiptProvider.notifier).loadMoreActiveShiftSales();
    }
  }

  /// A first page that doesn't overflow the viewport leaves nothing to
  /// scroll, so no scroll event would ever ask for the next one — a big
  /// screen, or a short shift-start list, shows a whole first page without
  /// scrolling. Check once layout is done and keep going, page after page,
  /// until the list overflows (or there is nothing more to load).
  void _loadMoreReceiptsIfShort() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _onReceiptListScroll();
    });
  }

  /// Reuses `PrintService.printReceipt(context, saleId)` unchanged — same
  /// call the post-checkout print button uses — so this screen never grows
  /// a second receipt-printing pipeline. Fetches the receipt first, on its
  /// own, so a load failure gets its own message — `PrintService
  /// .printReceipt` bundles "couldn't fetch the receipt" and "couldn't
  /// reach the printer" into a single bool and can't tell them apart.
  Future<void> _printOne(SaleResponse sale) async {
    if (_printingIds.contains(sale.id)) return;
    setState(() => _printingIds.add(sale.id));
    final l10n = context.l10n;
    final messenger = ScaffoldMessenger.of(context);
    final label = sale.invoiceNumber ?? '#${sale.id}';
    try {
      try {
        await ref.read(saleServiceProvider).getReceipt(sale.id);
      } catch (e) {
        if (mounted) {
          messenger.showSnackBar(
            SnackBar(
              content: Text(l10n.receiptsScreenLoadReceiptFailed(label)),
            ),
          );
        }
        return;
      }
      if (!mounted) return;
      final ok = await ref
          .read(printServiceProvider)
          .printReceipt(
            context,
            sale.id,
            scaleOffset: ref.read(printFontScaleOffsetProvider),
          );
      if (!ok && mounted) {
        messenger.showSnackBar(
          SnackBar(content: Text(l10n.receiptsScreenPrintReceiptFailed)),
        );
      }
    } finally {
      if (mounted) setState(() => _printingIds.remove(sale.id));
    }
  }

  // ─────────────────────────────────────────────
  // PRINT ALL — every sale matching the screen's CURRENT filters
  // (state.filteredSales, already unbounded — this screen's list endpoints
  // have no pagination to walk), not just what's on screen. Fetches full
  // detail per sale (bounded concurrency), then emits ONE PDF job (driver)
  // or ONE connect/print/disconnect batch (thermal) — never one job/
  // connection per receipt.
  // ─────────────────────────────────────────────

  Future<void> _printAllReceipts(List<SaleResponse> sales) async {
    final l10n = context.l10n;
    final navigator = Navigator.of(context);
    final messenger = ScaffoldMessenger.of(context);

    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(l10n.receiptsScreenPrintAllConfirmTitle),
        content: Text(l10n.receiptsScreenPrintAllConfirmBody(sales.length)),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: Text(l10n.commonCancel),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: Text(l10n.receiptsScreenPrintAll),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;

    // Defensive de-dupe by id: this screen's sale list has no pagination to
    // overlap, but keeping the guarantee explicit costs nothing and avoids
    // silently trusting that invariant forever.
    final ids = {for (final s in sales) s.id}.toList();

    setState(() => _printAllRunning = true);
    final progress = ValueNotifier(
      _PrintAllProgress(0, ids.length, l10n.receiptsScreenPreparingReceipts),
    );
    var cancelled = false;

    unawaited(
      showDialog<void>(
        context: context,
        barrierDismissible: false,
        builder: (ctx) => PopScope(
          canPop: false,
          child: ValueListenableBuilder<_PrintAllProgress>(
            valueListenable: progress,
            builder: (ctx, p, _) => AlertDialog(
              content: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  ),
                  const SizedBox(width: 16),
                  Expanded(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(p.stage),
                        const SizedBox(height: 4),
                        Text(
                          l10n.receiptsScreenPrintAllProgress(p.done, p.total),
                          style: TextStyle(
                            color: PosTheme.textSecondaryOf(ctx),
                            fontSize: 12,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              actions: p.stage == l10n.receiptsScreenPreparingReceipts
                  ? [
                      TextButton(
                        onPressed: () => cancelled = true,
                        child: Text(l10n.commonCancel),
                      ),
                    ]
                  : const [],
            ),
          ),
        ),
      ),
    );

    final failedLabels = <String>[];
    final viewModels = <ReceiptViewModel>[];
    var printJobFailed = false;
    String? printJobFailureMessage;
    final language = ref.read(appLanguageProvider);
    final saleService = ref.read(saleServiceProvider);

    try {
      // ── Prepare: full detail per sale, bounded concurrency ──
      final results = await mapBounded<int, ReceiptViewModel>(
        ids,
        (id) async {
          final raw = await saleService.getReceipt(id);
          final receipt = ReceiptResponse.fromJson(raw);
          return ReceiptViewModel.fromReceiptResponse(receipt, language, l10n);
        },
        isCancelled: () => cancelled,
        onProgress: (done, total) => progress.value = _PrintAllProgress(
          done,
          total,
          l10n.receiptsScreenPreparingReceipts,
        ),
      );

      if (cancelled) return;
      for (final r in results) {
        if (r.isOk) {
          viewModels.add(r.value!);
        } else {
          debugPrint(
            'Print All: failed to load receipt id=${r.item}: ${r.error}',
          );
          failedLabels.add('#${r.item}');
        }
      }
      if (viewModels.isEmpty) return;

      // ── Print: one PDF job, or one connect/disconnect thermal batch ──
      progress.value = _PrintAllProgress(
        0,
        viewModels.length,
        l10n.receiptsScreenPrintingReceipts,
      );
      final config = await ref.read(thermalPrinterServiceProvider).loadConfig();
      if (!mounted) return;

      final scaleOffset = ref.read(printFontScaleOffsetProvider);
      if (config.transportType == PrinterTransportType.pdfDriver) {
        final bytes = await ref
            .read(printServiceProvider)
            .buildReceiptsPdf(
              viewModels,
              config.paperSize,
              context: context,
              scaleOffset: scaleOffset,
            );
        progress.value = _PrintAllProgress(
          viewModels.length,
          viewModels.length,
          l10n.receiptsScreenPrintingReceipts,
        );
        await Printing.layoutPdf(
          onLayout: (_) => bytes,
          name: 'receipts_batch',
        );
      } else {
        if (!mounted) return;
        await ref
            .read(thermalPrinterServiceProvider)
            .printReceipts(
              context,
              viewModels,
              config,
              onProgress: (d, t) => progress.value = _PrintAllProgress(
                d,
                t,
                l10n.receiptsScreenPrintingReceipts,
              ),
              scaleOffset: scaleOffset,
            );
      }
    } catch (e) {
      debugPrint('Print All failed: $e');
      printJobFailed = true;
      if (e is ReceiptRenderException) printJobFailureMessage = e.message;
    } finally {
      navigator.pop(); // close the progress dialog
      progress.dispose();
      if (mounted) setState(() => _printAllRunning = false);
    }

    if (!mounted || cancelled) return;
    if (printJobFailed) {
      messenger.showSnackBar(
        SnackBar(
          content: Text(
            printJobFailureMessage ?? l10n.receiptsScreenPrintReceiptFailed,
          ),
        ),
      );
      return;
    }
    if (viewModels.isEmpty) {
      messenger.showSnackBar(
        SnackBar(
          content: Text(l10n.receiptsScreenPrintAllPartialFailure(ids.length)),
        ),
      );
      return;
    }
    messenger.showSnackBar(
      SnackBar(
        content: Text(
          l10n.receiptsScreenPrintAllDone(viewModels.length, ids.length),
        ),
      ),
    );
    if (failedLabels.isNotEmpty) {
      messenger.showSnackBar(
        SnackBar(
          content: Text(
            l10n.receiptsScreenPrintAllPartialFailure(failedLabels.length),
          ),
        ),
      );
    }
  }

  @override
  void dispose() {
    _searchCtl.dispose();
    _listScrollCtl.removeListener(_onReceiptListScroll);
    _listScrollCtl.dispose();
    super.dispose();
  }

  void _refresh() {
    if (_filterDate != null) {
      ref.read(receiptProvider.notifier).loadSalesForDate(_filterDate!);
    } else if (_showAllSales) {
      ref
          .read(receiptProvider.notifier)
          .loadAllSales(
            status: backendStatusQueryFor(
              ref.read(receiptProvider).statusFilter,
            ),
          );
    } else {
      ref.read(receiptProvider.notifier).loadActiveShiftSales(paged: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(receiptProvider);
    final displaySales = state.filteredSales;
    return Scaffold(
      appBar: AppBar(
        title: Text(
          _filterDate != null
              ? '${context.l10n.navReceipts} — ${formatReceiptDate(_filterDate!)}'
              : context.l10n.navReceipts,
        ),
        actions: [
          const PrintFontScaleControl(),
          IconButton(
            icon: _printAllRunning
                ? const SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Icon(Icons.print_outlined),
            tooltip: context.l10n.receiptsScreenPrintAllTooltip,
            // "Print All" prints individual tickets — meaningless in a bill
            // view, where each row is printed with its own button instead.
            onPressed:
                displaySales.isEmpty ||
                    _printAllRunning ||
                    state.viewMode != ReceiptViewMode.ticket
                ? null
                : () => _printAllReceipts(displaySales),
          ),
          IconButton(icon: const Icon(Icons.refresh), onPressed: _refresh),
        ],
      ),
      body: Column(
        children: [
          _buildSearchAndToggle(state),
          _buildViewModeToggle(state),
          _buildStatusFilterChips(state),
          _buildErrorAndCount(state, displaySales),
          Expanded(child: _buildBody(state, displaySales)),
        ],
      ),
    );
  }

  // ─────────────────────────────────────────────
  // SEARCH + SHIFT/ALL TOGGLE
  // ─────────────────────────────────────────────

  Widget _buildSearchAndToggle(ReceiptState state) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
      child: Row(
        children: [
          Expanded(
            child: TextField(
              controller: _searchCtl,
              decoration: InputDecoration(
                hintText: context.l10n.receiptsScreenSearchHint,
                prefixIcon: const Icon(Icons.search, size: 20),
                filled: true,
                fillColor: PosTheme.backgroundPageOf(context),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
                  borderSide: BorderSide.none,
                ),
                isDense: true,
                contentPadding: const EdgeInsets.symmetric(vertical: 0),
              ),
              style: const TextStyle(fontSize: 14),
              onChanged: (value) =>
                  ref.read(receiptProvider.notifier).setSearchQuery(value),
            ),
          ),
          const SizedBox(width: 12),
          SegmentedButton<bool>(
            segments: [
              ButtonSegment(
                value: false,
                label: Text(context.l10n.receiptsScreenShiftSegment),
              ),
              ButtonSegment(value: true, label: Text(context.l10n.commonAll)),
            ],
            selected: {_showAllSales},
            onSelectionChanged: (v) {
              setState(() {
                _showAllSales = v.first;
                _filterDate = null;
              });
              if (v.first) {
                ref
                    .read(receiptProvider.notifier)
                    .loadAllSales(
                      status: backendStatusQueryFor(state.statusFilter),
                    );
              } else {
                ref
                    .read(receiptProvider.notifier)
                    .loadActiveShiftSales(paged: true);
              }
            },
            style: const ButtonStyle(visualDensity: VisualDensity.compact),
          ),
        ],
      ),
    );
  }

  // ─────────────────────────────────────────────
  // STATUS FILTER CHIPS
  // ─────────────────────────────────────────────

  Widget _buildStatusFilterChips(ReceiptState state) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
      child: SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: Row(
          children: _statusFilters.map((status) {
            final selected = state.statusFilter == status;
            return Padding(
              padding: const EdgeInsets.only(right: 6),
              child: FilterChip(
                label: Text(
                  _statusFilterLabel(status),
                  style: TextStyle(
                    fontSize: 12,
                    color: selected ? Colors.white : null,
                  ),
                ),
                selected: selected,
                onSelected: (_) =>
                    ref.read(receiptProvider.notifier).setStatusFilter(status),
                selectedColor: PosTheme.primaryGreen,
                checkmarkColor: Colors.white,
                visualDensity: VisualDensity.compact,
              ),
            );
          }).toList(),
        ),
      ),
    );
  }

  /// Label for a filter chip's own key — `null` is "All", 'REFUNDED' here
  /// means the whole refund family (see `saleMatchesStatusFilter`), not
  /// just the literal REFUNDED status.
  String _statusFilterLabel(String? filterStatus) {
    switch (filterStatus) {
      case 'PAID':
        return context.l10n.receiptPaid;
      case 'VOID':
        return context.l10n.receiptsScreenStatusVoid;
      case 'REFUNDED':
        return context.l10n.receiptsScreenStatusRefunded;
      default:
        return context.l10n.commonAll;
    }
  }

  // ─────────────────────────────────────────────
  // ERROR + COUNT
  // ─────────────────────────────────────────────

  Widget _buildErrorAndCount(
    ReceiptState state,
    List<SaleResponse> displaySales,
  ) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (state.error != null)
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 0),
            child: Text(
              state.error!,
              style: const TextStyle(color: PosTheme.errorRed, fontSize: 12),
            ),
          ),
        if (!state.loading)
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
            child: Text(
              context.l10n.receiptsScreenReceiptCount(
                switch (state.viewMode) {
                  ReceiptViewMode.ticket => displaySales.length,
                  ReceiptViewMode.bill => state.bills.length,
                  ReceiptViewMode.combinedBill => state.combinedBills.length,
                }.toString(),
              ),
              style: TextStyle(
                fontSize: 12,
                color: PosTheme.textSecondaryOf(context),
              ),
            ),
          ),
      ],
    );
  }

  // ─────────────────────────────────────────────
  // LIST
  // ─────────────────────────────────────────────

  Widget _buildBody(ReceiptState state, List<SaleResponse> displaySales) {
    if (state.loading && state.sales.isEmpty) {
      return ListView(
        padding: const EdgeInsets.all(PosTheme.spacingMd),
        children: const [AdminListSkeleton()],
      );
    }
    // One row per ticket (default), per shared bill number, or per shared
    // combined (multi-table) bill number — a pure display regrouping of the
    // same fetched sales, see [ReceiptViewMode].
    final List<Widget Function()> rows = switch (state.viewMode) {
      ReceiptViewMode.ticket => [
        for (final sale in displaySales) () => _buildSaleCard(sale),
      ],
      ReceiptViewMode.bill => [
        for (final bill in state.bills) () => _buildBillCard(bill),
      ],
      ReceiptViewMode.combinedBill => [
        for (final bill in state.combinedBills)
          () => _buildCombinedBillCard(bill),
      ],
    };
    // "Show All Sales" and the bill/combined-bill groupings aren't paged —
    // see `ReceiptNotifier.loadActiveShiftSales`'s doc comment.
    final showTrailingSpinner =
        !_showAllSales &&
        state.viewMode == ReceiptViewMode.ticket &&
        state.hasMore;
    if (state.viewMode == ReceiptViewMode.ticket &&
        state.sales.length != _lastReceiptCount) {
      _lastReceiptCount = state.sales.length;
      _loadMoreReceiptsIfShort();
    }
    return RefreshIndicator(
      onRefresh: () async => _refresh(),
      child: rows.isEmpty
          ? ListView(children: [_buildEmptyState()])
          : ListView.builder(
              physics: const AlwaysScrollableScrollPhysics(),
              controller: _listScrollCtl,
              itemCount: rows.length + (showTrailingSpinner ? 1 : 0),
              itemBuilder: (_, i) => i >= rows.length
                  ? const Padding(
                      padding: EdgeInsets.symmetric(vertical: 16),
                      child: Center(
                        child: SizedBox(
                          width: 20,
                          height: 20,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        ),
                      ),
                    )
                  : rows[i](),
            ),
    );
  }

  Widget _buildEmptyState() {
    return SizedBox(
      height: 320,
      child: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              Icons.receipt_long_outlined,
              size: 56,
              color: PosTheme.textHintOf(context),
            ),
            const SizedBox(height: PosTheme.spacingMd),
            Text(
              context.l10n.receiptsScreenEmptyTitle,
              style: TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w600,
                color: PosTheme.textSecondaryOf(context),
              ),
            ),
            const SizedBox(height: 6),
            Text(
              context.l10n.receiptsScreenEmptySubtitle,
              style: TextStyle(
                fontSize: 13,
                color: PosTheme.textHintOf(context),
              ),
            ),
          ],
        ),
      ),
    );
  }

  // ─────────────────────────────────────────────
  // SALE LIST CARD
  // ─────────────────────────────────────────────

  Widget _buildSaleCard(SaleResponse sale) {
    final statusColor = statusColorFor(sale.status);
    final fmt = (double v) => formatAmount(v, sale.currency);
    return Card(
      margin: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
      elevation: 0.5,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(10),
        side: BorderSide(color: PosTheme.dividerColorOf(context)),
      ),
      child: InkWell(
        borderRadius: BorderRadius.circular(10),
        onTap: () async {
          await ref.read(receiptProvider.notifier).loadReceipt(sale.id);
          if (!mounted) return;
          final receipt = ref.read(receiptProvider).selectedReceipt;
          if (receipt == null) return;
          if (!context.mounted) return;
          Navigator.of(context).push(
            MaterialPageRoute<void>(
              builder: (_) =>
                  _ReceiptDetailScreen(receipt: receipt, onRefunded: _refresh),
            ),
          );
        },
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          child: Row(
            children: [
              Expanded(
                child: Row(
                  children: [
                    Container(
                      width: 32,
                      height: 32,
                      decoration: BoxDecoration(
                        color: statusColor.withValues(alpha: 0.1),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Icon(
                        statusIconFor(sale.status),
                        size: 18,
                        color: statusColor,
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            sale.invoiceNumber ??
                                context.l10n.receiptsScreenSaleFallback(
                                  sale.id.toString(),
                                ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Row(
                            children: [
                              Flexible(
                                child: Text(
                                  sale.customerName ??
                                      context.l10n.receiptsScreenWalkIn,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: TextStyle(
                                    fontSize: 12,
                                    color: PosTheme.textSecondaryOf(context),
                                  ),
                                ),
                              ),
                              if (sale.createdAt != null) ...[
                                const SizedBox(width: 8),
                                Text(
                                  _formatDate(sale.createdAt!),
                                  style: TextStyle(
                                    fontSize: 11,
                                    color: PosTheme.textHintOf(context),
                                  ),
                                ),
                              ],
                            ],
                          ),
                          if (sale.billNumber != null) ...[
                            const SizedBox(height: 2),
                            Text(
                              context.l10n.receiptsScreenBillNumber(
                                sale.billNumber!,
                              ),
                              style: TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w600,
                                color: PosTheme.accentBlue,
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 4),
              Flexible(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text(
                      fmt(sale.grandTotal),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontWeight: FontWeight.w700,
                        fontSize: 15,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 6,
                        vertical: 1,
                      ),
                      decoration: BoxDecoration(
                        color: statusColor.withValues(alpha: 0.1),
                        borderRadius: BorderRadius.circular(4),
                      ),
                      child: Text(
                        statusBadgeLabel(context, sale.status),
                        style: TextStyle(
                          fontSize: 9,
                          fontWeight: FontWeight.w700,
                          color: statusColor,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              _printingIds.contains(sale.id)
                  ? const Padding(
                      padding: EdgeInsets.all(8),
                      child: SizedBox(
                        width: 16,
                        height: 16,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      ),
                    )
                  : IconButton(
                      icon: const Icon(Icons.print_outlined, size: 18),
                      tooltip: context.l10n.receiptsScreenPrintReceipt,
                      color: PosTheme.textHintOf(context),
                      visualDensity: VisualDensity.compact,
                      onPressed: () => _printOne(sale),
                    ),
              Icon(
                Icons.chevron_right,
                size: 18,
                color: PosTheme.textHintOf(context),
              ),
            ],
          ),
        ),
      ),
    );
  }

  // ─────────────────────────────────────────────
  // BILL / COMBINED-BILL VIEW MODES
  // ─────────────────────────────────────────────

  /// Ticket / Bill / CBill segmented toggle — switches [ReceiptState
  /// .filteredSales] (every order, unchanged) for [ReceiptState.bills] (the
  /// same sales grouped by shared `billNumber`) or [ReceiptState
  /// .combinedBills] (grouped by shared `combinedBillNumber`), so a table's
  /// whole "Pay Bill" settlement — or several tables paid together — can be
  /// found and viewed as the one combined receipt it was shown as at payment
  /// time, not just as separate TKT rows that happen to reference it.
  Widget _buildViewModeToggle(ReceiptState state) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
      child: SizedBox(
        width: double.infinity,
        child: SegmentedButton<ReceiptViewMode>(
          segments: [
            ButtonSegment(
              value: ReceiptViewMode.ticket,
              label: Text(context.l10n.receiptsScreenViewModeTicket),
              icon: const Icon(Icons.receipt_outlined, size: 16),
            ),
            ButtonSegment(
              value: ReceiptViewMode.bill,
              label: Text(context.l10n.receiptsScreenViewModeBill),
              icon: const Icon(Icons.receipt_long_outlined, size: 16),
            ),
            ButtonSegment(
              value: ReceiptViewMode.combinedBill,
              label: Text(context.l10n.receiptsScreenViewModeCombinedBill),
              icon: const Icon(Icons.table_restaurant_outlined, size: 16),
            ),
          ],
          selected: {state.viewMode},
          showSelectedIcon: false,
          style: const ButtonStyle(visualDensity: VisualDensity.compact),
          onSelectionChanged: (selection) =>
              ref.read(receiptProvider.notifier).setViewMode(selection.first),
        ),
      ),
    );
  }

  /// One row in [ReceiptViewMode.bill] — see [BillSummary]'s doc comment.
  Widget _buildBillCard(BillSummary bill) {
    return _BillListCard(
      number: bill.billNumber,
      grandTotal: bill.grandTotal,
      currency: bill.currency,
      status: bill.status,
      createdAt: bill.latestCreatedAt,
      details: [
        if (bill.tableNumber != null)
          context.l10n.receiptsScreenBillTableLabel(bill.tableNumber!),
        context.l10n.receiptsScreenBillTicketCount(bill.ticketCount.toString()),
      ],
      printing: _printingBillNumbers.contains(bill.billNumber),
      formatDate: _formatDate,
      onTap: () => _openBill(
        () => ref.read(receiptProvider.notifier).loadBill(bill.billNumber),
      ),
      onPrint: () => _printBill(
        number: bill.billNumber,
        inFlight: _printingBillNumbers,
        fetch: () =>
            ref.read(saleServiceProvider).getBillByNumber(bill.billNumber),
      ),
    );
  }

  /// One row in [ReceiptViewMode.combinedBill] — see [CombinedBillSummary]'s
  /// doc comment. Same visual shape as [_buildBillCard], keyed on
  /// `combinedBillNumber` and showing how many tables it covered.
  Widget _buildCombinedBillCard(CombinedBillSummary bill) {
    return _BillListCard(
      number: bill.combinedBillNumber,
      grandTotal: bill.grandTotal,
      currency: bill.currency,
      status: bill.status,
      createdAt: bill.latestCreatedAt,
      details: [
        context.l10n.receiptsScreenCombinedBillTableCount(
          bill.tableCount.toString(),
        ),
        context.l10n.receiptsScreenBillTicketCount(bill.ticketCount.toString()),
      ],
      printing: _printingCombinedBillNumbers.contains(bill.combinedBillNumber),
      formatDate: _formatDate,
      onTap: () => _openBill(
        () => ref
            .read(receiptProvider.notifier)
            .loadCombinedBill(bill.combinedBillNumber),
      ),
      onPrint: () => _printBill(
        number: bill.combinedBillNumber,
        inFlight: _printingCombinedBillNumbers,
        fetch: () => ref
            .read(saleServiceProvider)
            .getCombinedBillByNumber(bill.combinedBillNumber),
      ),
    );
  }

  /// Loads the tapped bill through the provider (which surfaces a failure in
  /// the strip above the list) and, once it's in, pushes its detail screen.
  Future<void> _openBill(Future<void> Function() load) async {
    await load();
    if (!mounted) return;
    final bill = ref.read(receiptProvider).selectedBill;
    if (bill == null) return;
    await Navigator.of(context).push(
      MaterialPageRoute<void>(builder: (_) => _BillDetailScreen(bill: bill)),
    );
  }

  /// Per-row print for a bill or combined bill. A summary row only carries
  /// totals/counts, so this fetches the authoritative detail first (with its
  /// own failure message, distinct from a printer failure) and prints it via
  /// the same [billDetailViewModel] the detail screen renders — so what
  /// prints is exactly what's shown, grouped per table for a combined bill.
  Future<void> _printBill({
    required String number,
    required Set<String> inFlight,
    required Future<BillDetailResponse> Function() fetch,
  }) async {
    if (inFlight.contains(number)) return;
    setState(() => inFlight.add(number));
    final l10n = context.l10n;
    final messenger = ScaffoldMessenger.of(context);
    try {
      final BillDetailResponse detail;
      try {
        detail = await fetch();
      } catch (e) {
        debugPrint('Print bill: failed to load $number: $e');
        if (mounted) {
          messenger.showSnackBar(
            SnackBar(
              content: Text(l10n.receiptsScreenLoadReceiptFailed(number)),
            ),
          );
        }
        return;
      }
      if (!mounted) return;
      final vm = billDetailViewModel(
        detail,
        language: ref.read(appLanguageProvider),
        l10n: l10n,
        khrRate: ref.read(khrUsdExchangeRateProvider),
      );
      final ok = await ref
          .read(printServiceProvider)
          .printReceiptViewModel(
            context,
            vm,
            jobName: detail.billNumber,
            scaleOffset: ref.read(printFontScaleOffsetProvider),
          );
      if (!ok && mounted) {
        messenger.showSnackBar(
          SnackBar(content: Text(l10n.receiptsScreenPrintReceiptFailed)),
        );
      }
    } finally {
      if (mounted) setState(() => inFlight.remove(number));
    }
  }

  String _formatDate(String iso) {
    try {
      // .difference() is correct either way (subtracts absolute instants),
      // but the 'M/D' fallback reads local calendar fields directly —
      // those must be converted from the raw UTC value first, or a receipt
      // from just after local midnight can show the previous UTC day.
      final dt = DateTime.parse(iso).toLocal();
      final diff = DateTime.now().difference(dt);
      if (diff.inMinutes < 1) return context.l10n.receiptsScreenJustNow;
      if (diff.inHours < 1) {
        return context.l10n.receiptsScreenMinutesAgo(diff.inMinutes.toString());
      }
      if (diff.inHours < 24) {
        return context.l10n.receiptsScreenHoursAgo(diff.inHours.toString());
      }
      if (diff.inDays < 7) {
        return context.l10n.receiptsScreenDaysAgo(diff.inDays.toString());
      }
      return '${dt.month}/${dt.day}';
    } catch (_) {
      return iso;
    }
  }
}

// ═══════════════════════════════════════════════════════════════════
// Bill / combined-bill support — shared by the list rows, per-row print and
// the bill detail screen.
// ═══════════════════════════════════════════════════════════════════

/// [ReceiptViewModel] for a settled/paid [BillDetailResponse] — used by both
/// the on-screen [_BillDetailScreen] and the per-row print from the list, so
/// they never drift apart. Deliberately omits `isBill`/`isDineIn`: those only
/// apply to a pre-payment bill printed before any payment exists (see
/// [ReceiptViewModel.isBill]) — this bill is already paid/credited, so it
/// renders with the normal Paid/Cash Received/Change section, not "UNPAID".
/// Passes [BillDetailResponse.tableSections] straight through when present (a
/// combined multi-table bill), so it renders grouped by table exactly like it
/// originally printed — see [ReceiptViewModel.tableGroups].
ReceiptViewModel billDetailViewModel(
  BillDetailResponse bill, {
  required AppLanguage language,
  required AppLocalizations l10n,
  required double? khrRate,
}) {
  final settledAt = parseBackendTimestamp(
    bill.isCredit ? bill.creditedAt : bill.paidAt,
  );
  return ReceiptViewModel.fromSessionBill(
    language: language,
    l10n: l10n,
    items: bill.items,
    tickets: bill.tickets,
    tableSections: bill.tableSections,
    subtotal: bill.subtotal,
    discountAmount: bill.discountAmount,
    taxAmount: bill.taxAmount,
    total: bill.grandTotal,
    paidAmount: bill.paidAmount,
    invoiceNumber: bill.billNumber,
    tableNumber: bill.tableNumber,
    // A table-session bill is always a dine-in order.
    orderMode: OrderMode.dineIn,
    currency: bill.currency,
    saleDate: settledAt != null ? formatReceiptDate(settledAt) : '',
    saleTime: settledAt != null ? formatReceiptTime(settledAt) : '',
    localKhrUsdRate: khrRate,
    customerName: bill.customerName,
  );
}

/// A bill's badge is "PAID" or "CREDIT" (never a mix — a bill is settled by
/// one "Pay Bill" or one credit call). [statusColorFor]/[statusBadgeLabel]
/// only know per-ticket statuses, so CREDIT is given the amber "owed" color
/// [creditStatusColor] uses for an open credit.
Color _billStatusColor(String? status) =>
    status == 'CREDIT' ? creditStatusColor(null) : statusColorFor(status ?? '');

/// One row in a bill/combined-bill list. Same visual shape as the ticket
/// card (status color, total, print, chevron) so switching modes doesn't feel
/// like a different screen, but keyed on the shared number and its counts.
class _BillListCard extends StatelessWidget {
  const _BillListCard({
    required this.number,
    required this.grandTotal,
    required this.details,
    required this.printing,
    required this.formatDate,
    required this.onTap,
    required this.onPrint,
    this.currency,
    this.status,
    this.createdAt,
  });

  final String number;
  final double grandTotal;
  final String? currency;
  final String? status;
  final String? createdAt;

  /// Short facts under the number — table label / table count / ticket count.
  final List<String> details;
  final bool printing;
  final String Function(String iso) formatDate;
  final VoidCallback onTap;
  final VoidCallback onPrint;

  @override
  Widget build(BuildContext context) {
    final statusColor = _billStatusColor(status);
    return Card(
      margin: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
      elevation: 0.5,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(10),
        side: BorderSide(color: PosTheme.dividerColorOf(context)),
      ),
      child: InkWell(
        borderRadius: BorderRadius.circular(10),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          child: Row(
            children: [
              Container(
                width: 32,
                height: 32,
                decoration: BoxDecoration(
                  color: statusColor.withValues(alpha: 0.1),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Icon(
                  Icons.receipt_long_outlined,
                  size: 18,
                  color: statusColor,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      number,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Wrap(
                      spacing: 8,
                      children: [
                        for (final d in details)
                          Text(
                            d,
                            style: TextStyle(
                              fontSize: 12,
                              color: PosTheme.textSecondaryOf(context),
                            ),
                          ),
                        if (createdAt != null)
                          Text(
                            formatDate(createdAt!),
                            style: TextStyle(
                              fontSize: 11,
                              color: PosTheme.textHintOf(context),
                            ),
                          ),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 4),
              Flexible(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text(
                      formatAmount(grandTotal, currency),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontWeight: FontWeight.w700,
                        fontSize: 15,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 6,
                        vertical: 1,
                      ),
                      decoration: BoxDecoration(
                        color: statusColor.withValues(alpha: 0.1),
                        borderRadius: BorderRadius.circular(4),
                      ),
                      child: Text(
                        statusBadgeLabel(context, status ?? ''),
                        style: TextStyle(
                          fontSize: 9,
                          fontWeight: FontWeight.w700,
                          color: statusColor,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              printing
                  ? const Padding(
                      padding: EdgeInsets.all(8),
                      child: SizedBox(
                        width: 16,
                        height: 16,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      ),
                    )
                  : IconButton(
                      icon: const Icon(Icons.print_outlined, size: 18),
                      tooltip: context.l10n.receiptsScreenPrintReceipt,
                      color: PosTheme.textHintOf(context),
                      visualDensity: VisualDensity.compact,
                      onPressed: onPrint,
                    ),
              Icon(
                Icons.chevron_right,
                size: 18,
                color: PosTheme.textHintOf(context),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Detail for a bill / combined bill — the combined view a "Pay Bill"/credit
/// settlement was originally shown as right after paying, fetched again by
/// number. Reuses the exact same [ReceiptPaperView] print layout via
/// [billDetailViewModel] ([ReceiptViewModel.fromSessionBill], the same
/// factory `payment_screen.dart` feeds from a fresh settlement response), so a
/// bill looked back up later prints/previews identically to how it looked the
/// moment it was paid. No refund/void/credit-repayment actions here: those
/// apply to one Sale at a time — find the individual ticket in Ticket mode
/// for that.
class _BillDetailScreen extends ConsumerStatefulWidget {
  const _BillDetailScreen({required this.bill});

  final BillDetailResponse bill;

  @override
  ConsumerState<_BillDetailScreen> createState() => _BillDetailScreenState();
}

class _BillDetailScreenState extends ConsumerState<_BillDetailScreen> {
  bool _printing = false;

  ReceiptViewModel _viewModel() => billDetailViewModel(
    widget.bill,
    language: ref.read(appLanguageProvider),
    l10n: context.l10n,
    khrRate: ref.read(khrUsdExchangeRateProvider),
  );

  Future<void> _print() async {
    setState(() => _printing = true);
    final messenger = ScaffoldMessenger.of(context);
    final l10n = context.l10n;
    try {
      final ok = await ref
          .read(printServiceProvider)
          .printReceiptViewModel(
            context,
            _viewModel(),
            jobName: widget.bill.billNumber,
            scaleOffset: ref.read(printFontScaleOffsetProvider),
          );
      if (!ok && mounted) {
        messenger.showSnackBar(
          SnackBar(content: Text(l10n.receiptsScreenPrintReceiptFailed)),
        );
      }
    } finally {
      if (mounted) setState(() => _printing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final bill = widget.bill;
    // Watched (not read) so a language/rate/font-scale change re-renders.
    final vm = billDetailViewModel(
      bill,
      language: ref.watch(appLanguageProvider),
      l10n: context.l10n,
      khrRate: ref.watch(khrUsdExchangeRateProvider),
    );
    final scaleOffset = ref.watch(printFontScaleOffsetProvider);
    final status = bill.isCredit ? 'CREDIT' : 'PAID';
    final statusColor = _billStatusColor(status);

    return Scaffold(
      appBar: AppBar(
        title: Text(vm.invoiceNumber),
        actions: [
          const PrintFontScaleControl(),
          IconButton(
            icon: _printing
                ? const SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Icon(Icons.print_outlined),
            tooltip: context.l10n.receiptsScreenPrintReceipt,
            onPressed: _printing ? null : _print,
          ),
        ],
      ),
      body: LayoutBuilder(
        builder: (context, constraints) {
          // Same sizing rule as the ticket detail: cap at the paper width on
          // wide screens, shrink to fit narrow phones.
          const horizontalPadding = 20.0 * 2;
          final receiptWidth = (constraints.maxWidth - horizontalPadding).clamp(
            0.0,
            kReceiptContentWidth,
          );
          return SingleChildScrollView(
            padding: const EdgeInsets.all(20),
            child: Center(
              child: ConstrainedBox(
                constraints: BoxConstraints(maxWidth: receiptWidth),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    ReceiptPaperView(
                      receipt: vm,
                      width: receiptWidth,
                      typography: ReceiptTypography.from(
                        ReceiptFontSizes.mm80.scaled(scaleOffset),
                      ),
                    ),
                    const SizedBox(height: 14),
                    Center(
                      child: Text(
                        statusBadgeLabel(context, status),
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                          letterSpacing: 1.5,
                          color: statusColor,
                        ),
                      ),
                    ),
                    const SizedBox(height: 4),
                    Center(
                      child: Text(
                        context.l10n.receiptsScreenBillTicketCount(
                          bill.saleIds.length.toString(),
                        ),
                        style: TextStyle(
                          fontSize: 12,
                          color: PosTheme.textSecondaryOf(context),
                        ),
                      ),
                    ),
                    if (bill.isCredit && bill.customerName != null) ...[
                      const SizedBox(height: 2),
                      Center(
                        child: Text(
                          bill.customerName!,
                          style: TextStyle(
                            fontSize: 12,
                            color: PosTheme.textSecondaryOf(context),
                          ),
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}

// ═══════════════════════════════════════════════════════════════════
// Status label/color/icon mapping — shared by the list card and the
// detail screen below, top-level so both can reach it without a
// BuildContext-bearing State object.
// ═══════════════════════════════════════════════════════════════════

/// Readable label for an actual sale's status (badges) — every real
/// backend status gets a distinct label; anything unmapped falls back to
/// its raw value rather than showing blank.
String statusBadgeLabel(BuildContext context, String status) {
  switch (status) {
    case 'PAID':
      return context.l10n.receiptPaid;
    case 'VOID':
      return context.l10n.receiptsScreenStatusVoid;
    case 'REFUNDED':
      return context.l10n.receiptsScreenStatusRefunded;
    case 'PARTIALLY_REFUNDED':
      return context.l10n.receiptsScreenStatusPartiallyRefunded;
    case 'CREDIT':
      return context.l10n.receiptsScreenStatusCredit;
    case 'DRAFT':
      return context.l10n.receiptsScreenStatusDraft;
    case 'HOLD':
      return context.l10n.receiptsScreenStatusHold;
    default:
      return status;
  }
}

/// Distinct color per status family so VOID/REFUNDED/etc. don't all
/// collapse into the same "not paid" orange.
Color statusColorFor(String status) {
  switch (status) {
    case 'PAID':
      return PosTheme.primaryGreen;
    case 'VOID':
      return PosTheme.errorRed;
    case 'REFUNDED':
    case 'PARTIALLY_REFUNDED':
      return PosTheme.warningAmber;
    default:
      return PosTheme.textSecondary;
  }
}

/// A clock/"pending" icon for VOID (a cancelled ticket) reads as "still
/// waiting", which is wrong — this maps each status to a fitting icon
/// instead of a binary paid/not-paid check.
IconData statusIconFor(String status) {
  switch (status) {
    case 'PAID':
      return Icons.check_circle_rounded;
    case 'VOID':
      return Icons.block_rounded;
    case 'REFUNDED':
    case 'PARTIALLY_REFUNDED':
      return Icons.replay_rounded;
    default:
      return Icons.access_time_rounded;
  }
}

// ═══════════════════════════════════════════════════════════════════
// Detail screen — pushed from a sale card. Mobile's push-navigation
// replacement for source's inline split-pane detail (see this file's
// header comment).
// ═══════════════════════════════════════════════════════════════════

class _ReceiptDetailScreen extends ConsumerStatefulWidget {
  const _ReceiptDetailScreen({required this.receipt, required this.onRefunded});

  final ReceiptResponse receipt;

  /// Called after a successful refund so the caller's list re-fetches —
  /// this screen only reloads its own single receipt.
  final VoidCallback onRefunded;

  @override
  ConsumerState<_ReceiptDetailScreen> createState() =>
      _ReceiptDetailScreenState();
}

class _ReceiptDetailScreenState extends ConsumerState<_ReceiptDetailScreen> {
  bool _printing = false;
  bool _savingPdf = false;

  ReceiptResponse get receipt => widget.receipt;

  /// Same as `_ReceiptsScreenState._printOne` — reuses
  /// `PrintService.printReceipt` unchanged.
  Future<void> _print() async {
    setState(() => _printing = true);
    final messenger = ScaffoldMessenger.of(context);
    try {
      final ok = await ref
          .read(printServiceProvider)
          .printReceipt(
            context,
            receipt.saleId,
            scaleOffset: ref.read(printFontScaleOffsetProvider),
          );
      if (!ok && mounted) {
        messenger.showSnackBar(
          SnackBar(
            content: Text(context.l10n.receiptsScreenPrintReceiptFailed),
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _printing = false);
    }
  }

  /// Exports the receipt to a shareable PDF file via the exact same
  /// `PrintService.buildReceiptPdf` the print pipeline uses — no second
  /// PDF template.
  Future<void> _savePdf(ReceiptViewModel vm) async {
    setState(() => _savingPdf = true);
    final messenger = ScaffoldMessenger.of(context);
    try {
      final config = await ref.read(thermalPrinterServiceProvider).loadConfig();
      if (!mounted) return;
      final bytes = await ref
          .read(printServiceProvider)
          .buildReceiptPdf(
            vm,
            config.paperSize,
            context: context,
            scaleOffset: ref.read(printFontScaleOffsetProvider),
          );
      await Printing.sharePdf(
        bytes: bytes,
        filename: '${vm.invoiceNumber}.pdf',
      );
    } catch (e) {
      if (mounted) {
        messenger.showSnackBar(
          SnackBar(
            content: Text(context.l10n.receiptsScreenPrintReceiptFailed),
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _savingPdf = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final language = ref.watch(appLanguageProvider);
    final vm = ReceiptViewModel.fromReceiptResponse(
      receipt,
      language,
      context.l10n,
    );
    final canRefund =
        receipt.status == 'PAID' || receipt.status == 'PARTIALLY_REFUNDED';
    final scaleOffset = ref.watch(printFontScaleOffsetProvider);

    return Scaffold(
      appBar: AppBar(
        title: Text(vm.invoiceNumber),
        actions: [
          const PrintFontScaleControl(),
          IconButton(
            icon: _savingPdf
                ? const SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Icon(Icons.picture_as_pdf_outlined),
            tooltip: context.l10n.receiptsScreenSavePdf,
            onPressed: _savingPdf ? null : () => _savePdf(vm),
          ),
          IconButton(
            icon: _printing
                ? const SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Icon(Icons.print_outlined),
            tooltip: context.l10n.receiptsScreenPrintReceipt,
            onPressed: _printing ? null : _print,
          ),
        ],
      ),
      body: LayoutBuilder(
        builder: (context, constraints) {
          // Cap at kReceiptContentWidth (the paper-size default) on wide
          // screens, but shrink to fit narrow phones instead of overflowing
          // past the edge — a fixed 380px never fit a 320-360px phone with
          // this padding, and SingleChildScrollView only scrolls vertically.
          const horizontalPadding = 20.0 * 2;
          final receiptWidth = (constraints.maxWidth - horizontalPadding).clamp(
            0.0,
            kReceiptContentWidth,
          );
          return SingleChildScrollView(
            padding: const EdgeInsets.all(20),
            child: Center(
              child: ConstrainedBox(
                constraints: BoxConstraints(maxWidth: receiptWidth),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    ReceiptPaperView(
                      receipt: vm,
                      width: receiptWidth,
                      typography: ReceiptTypography.from(
                        ReceiptFontSizes.mm80.scaled(scaleOffset),
                      ),
                    ),
                    const SizedBox(height: 14),
                    if (receipt.status != null)
                      Center(
                        child: Text(
                          // A credit sale shows its computed status (Open/
                          // Overdue/…) rather than the generic "Credit".
                          receipt.status == 'CREDIT' &&
                                  receipt.creditStatus != null
                              ? creditStatusLabel(
                                  context.l10n,
                                  receipt.creditStatus,
                                )
                              : statusBadgeLabel(context, receipt.status!),
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            letterSpacing: 1.5,
                            color: receipt.status == 'CREDIT'
                                ? creditStatusColor(receipt.creditStatus)
                                : statusColorFor(receipt.status!),
                          ),
                        ),
                      ),
                    // Record a repayment against a credit sale that still has
                    // a balance owing — the same dialog the customer's credit
                    // detail screen uses.
                    if (receipt.status == 'CREDIT' &&
                        (receipt.remainingBalance ?? 0) > 0) ...[
                      const SizedBox(height: 14),
                      Center(
                        child: TextButton.icon(
                          onPressed: _recordCreditPayment,
                          icon: const Icon(Icons.payments_outlined, size: 16),
                          label: Text(
                            context.l10n.receiptsScreenRecordPaymentAction,
                          ),
                          style: TextButton.styleFrom(
                            foregroundColor: PosTheme.primaryGreen,
                          ),
                        ),
                      ),
                    ],
                    // Reverses a mistaken cancellation — see
                    // SaleService#restore's doc comment (backend) for why
                    // this is limited to a ticket that was never actually
                    // paid; the backend rejects (with a clear message shown
                    // in the dialog) the one theoretical case that isn't.
                    if (receipt.status == 'VOID') ...[
                      const SizedBox(height: 14),
                      Center(
                        child: TextButton.icon(
                          onPressed: () => _showRestoreDialog(context, ref),
                          icon: const Icon(Icons.restore, size: 16),
                          label: Text(context.l10n.receiptsScreenRestoreAction),
                          style: TextButton.styleFrom(
                            foregroundColor: PosTheme.primaryGreen,
                          ),
                        ),
                      ),
                    ],
                    if (canRefund) ...[
                      const SizedBox(height: 14),
                      Center(
                        child: TextButton.icon(
                          onPressed: () => _showRefundDialog(context, ref),
                          icon: const Icon(Icons.replay, size: 16),
                          label: Text(context.l10n.receiptsScreenRefund),
                          style: TextButton.styleFrom(
                            foregroundColor: PosTheme.errorRed,
                          ),
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ),
          );
        },
      ),
    );
  }

  /// Opens the shared credit-repayment dialog (the same one the customer's
  /// credit detail screen uses — see `credit_repayment_dialog.dart`) for the
  /// sale shown here. [ReceiptResponse] doesn't carry every [SaleResponse]
  /// field, but it has everything the dialog needs (id/invoiceNumber/total/
  /// paidAmount/customerName/credit fields), so it's translated into one
  /// rather than issuing a second `getSale` fetch for the same data.
  Future<void> _recordCreditPayment() async {
    final sale = SaleResponse(
      id: receipt.saleId,
      invoiceNumber: receipt.saleNumber,
      status: receipt.status ?? 'CREDIT',
      grandTotal: receipt.total,
      paidAmount: receipt.paidAmount,
      customerName: receipt.customerName,
      currency: receipt.currency,
      creditDueAt: receipt.creditDueAt,
      creditExpiresAt: receipt.creditExpiresAt,
      creditStatus: receipt.creditStatus,
    );
    final updated = await showCreditRepaymentDialog(context, ref, sale: sale);
    if (updated == null || !mounted) return;
    // Same as a refund: refresh the list behind this screen and go back to it.
    widget.onRefunded();
    Navigator.of(context).pop();
  }

  /// Same manager-approval shape as [_showRefundDialog] — reversing a
  /// cancellation is sensitive the same way refunding one is (see
  /// SaleService#restore's doc comment, backend).
  void _showRestoreDialog(BuildContext context, WidgetRef ref) {
    final managerEmailCtl = TextEditingController();
    final managerPasswordCtl = TextEditingController();
    bool submitting = false;
    String? error;

    showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) {
          Future<void> submit() async {
            setDialogState(() {
              submitting = true;
              error = null;
            });
            try {
              await ref
                  .read(saleServiceProvider)
                  .restoreSale(
                    receipt.saleId,
                    managerEmail: managerEmailCtl.text.trim(),
                    managerPassword: managerPasswordCtl.text,
                  );
              if (!ctx.mounted) return;
              Navigator.of(ctx).pop();
              widget.onRefunded();
              if (context.mounted) {
                Navigator.of(context).pop();
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                    content: Text(context.l10n.receiptsScreenRestoreSubmitted),
                    backgroundColor: PosTheme.primaryGreen,
                  ),
                );
              }
            } catch (e) {
              setDialogState(() {
                submitting = false;
                error = e.toString();
              });
            }
          }

          return AlertDialog(
            title: Text(context.l10n.receiptsScreenRestoreAction),
            content: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    context.l10n.receiptsScreenRestoreConfirmPrefix(
                      receipt.saleNumber ??
                          context.l10n.receiptsScreenRefundReceiptFallback(
                            receipt.saleId.toString(),
                          ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: managerEmailCtl,
                    enabled: !submitting,
                    decoration: InputDecoration(
                      labelText: context.l10n.receiptsScreenManagerEmailLabel,
                      isDense: true,
                    ),
                    keyboardType: TextInputType.emailAddress,
                  ),
                  const SizedBox(height: 8),
                  TextField(
                    controller: managerPasswordCtl,
                    enabled: !submitting,
                    decoration: InputDecoration(
                      labelText:
                          context.l10n.receiptsScreenManagerPasswordLabel,
                      isDense: true,
                    ),
                    obscureText: true,
                  ),
                  if (error != null) ...[
                    const SizedBox(height: 8),
                    Text(
                      error!,
                      style: const TextStyle(
                        color: PosTheme.errorRed,
                        fontSize: 12,
                      ),
                    ),
                  ],
                ],
              ),
            ),
            actions: [
              TextButton(
                onPressed: submitting ? null : () => Navigator.pop(ctx),
                child: Text(context.l10n.commonCancel),
              ),
              ElevatedButton(
                onPressed: submitting ? null : submit,
                style: ElevatedButton.styleFrom(
                  backgroundColor: PosTheme.primaryGreen,
                  foregroundColor: Colors.white,
                ),
                child: submitting
                    ? const SizedBox(
                        width: 16,
                        height: 16,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: Colors.white,
                        ),
                      )
                    : Text(context.l10n.receiptsScreenConfirmRestoreButton),
              ),
            ],
          );
        },
      ),
    );
  }

  void _showRefundDialog(BuildContext context, WidgetRef ref) {
    final remaining = receipt.total - receipt.refundedAmount;
    final cur = readCurrency(ref);
    final reasonCtl = TextEditingController();
    final managerEmailCtl = TextEditingController();
    final managerPasswordCtl = TextEditingController();
    bool submitting = false;
    String? error;

    showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) {
          Future<void> submit() async {
            setDialogState(() {
              submitting = true;
              error = null;
            });
            try {
              await ref
                  .read(saleServiceProvider)
                  .refundSale(
                    receipt.saleId,
                    amount: remaining,
                    method: 'CASH',
                    reason: reasonCtl.text.trim(),
                    managerEmail: managerEmailCtl.text.trim(),
                    managerPassword: managerPasswordCtl.text,
                  );
              if (!ctx.mounted) return;
              Navigator.of(ctx).pop();
              widget.onRefunded();
              if (context.mounted) {
                Navigator.of(context).pop();
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                    content: Text(context.l10n.receiptsScreenRefundSubmitted),
                    backgroundColor: PosTheme.primaryGreen,
                  ),
                );
              }
            } catch (e) {
              setDialogState(() {
                submitting = false;
                error = e.toString();
              });
            }
          }

          return AlertDialog(
            title: Text(context.l10n.receiptsScreenRefund),
            content: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '${context.l10n.receiptsScreenRefundConfirmPrefix(receipt.saleNumber ?? context.l10n.receiptsScreenRefundReceiptFallback(receipt.saleId.toString()))}\n\n'
                    '${context.l10n.receiptsScreenRefundTotalLine(formatAmount(receipt.total, cur))}'
                    '${receipt.refundedAmount > 0 ? '\n${context.l10n.receiptsScreenRefundAlreadyRefundedLine(formatAmount(receipt.refundedAmount, cur))}' : ''}'
                    '\n${context.l10n.receiptsScreenRefundAmountLine(formatAmount(remaining, cur))}',
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: reasonCtl,
                    enabled: !submitting,
                    decoration: InputDecoration(
                      labelText: context.l10n.receiptsScreenReasonOptionalLabel,
                      isDense: true,
                    ),
                  ),
                  const SizedBox(height: 8),
                  TextField(
                    controller: managerEmailCtl,
                    enabled: !submitting,
                    decoration: InputDecoration(
                      labelText: context.l10n.receiptsScreenManagerEmailLabel,
                      isDense: true,
                    ),
                    keyboardType: TextInputType.emailAddress,
                  ),
                  const SizedBox(height: 8),
                  TextField(
                    controller: managerPasswordCtl,
                    enabled: !submitting,
                    decoration: InputDecoration(
                      labelText:
                          context.l10n.receiptsScreenManagerPasswordLabel,
                      isDense: true,
                    ),
                    obscureText: true,
                  ),
                  if (error != null) ...[
                    const SizedBox(height: 8),
                    Text(
                      error!,
                      style: const TextStyle(
                        color: PosTheme.errorRed,
                        fontSize: 12,
                      ),
                    ),
                  ],
                ],
              ),
            ),
            actions: [
              TextButton(
                onPressed: submitting ? null : () => Navigator.pop(ctx),
                child: Text(context.l10n.commonCancel),
              ),
              ElevatedButton(
                onPressed: submitting || remaining <= 0 ? null : submit,
                style: ElevatedButton.styleFrom(
                  backgroundColor: PosTheme.errorRed,
                  foregroundColor: Colors.white,
                ),
                child: submitting
                    ? const SizedBox(
                        width: 16,
                        height: 16,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: Colors.white,
                        ),
                      )
                    : Text(context.l10n.receiptsScreenConfirmRefundButton),
              ),
            ],
          );
        },
      ),
    );
  }
}
