import '../../../../core/config/currency_utils.dart';
import '../../../../core/providers/language_provider.dart';
import '../../../../core/utils/bilingual.dart';
import '../../../../core/utils/khmer_text.dart';
import '../../../../core/utils/receipt_date_format.dart';
import '../../../../l10n/generated/app_localizations.dart';
import '../../models/cart_models.dart';
import '../../models/dining_session_models.dart';
import '../../models/receipt_models.dart';
import '../../utils/credit_status.dart';
import 'receipt_labels.dart';

/// Ported from `frontend-flutter-pos/lib/features/pos/services/printing/
/// receipt_view_model.dart` — COPY/ADAPT NEARLY EXACTLY, full file. This is
/// the single source of truth for receipt content: the on-screen preview
/// (`ReceiptPreviewScreen`/`ReceiptsScreen`) reads from this same model
/// Day 13/14/15's PDF/ESC-POS/bitmap pipelines will too, once they exist —
/// never a separately-formatted copy of the same receipt.
class ReceiptLineViewModel {
  const ReceiptLineViewModel({
    required this.name,
    required this.qty,
    required this.unitPrice,
    required this.lineTotal,
    this.basePrice = 0,
    this.modifierAmount = 0,
    this.modifierSummary,
    this.note,
    this.roundId,
  });

  final String name;
  final double qty;
  final double unitPrice;
  final double lineTotal;
  final double basePrice;
  final double modifierAmount;
  final String? modifierSummary;
  final String? note;

  /// Which QR self-order round this line came from, if any — see
  /// `CartItem.roundId`. Used by [ReceiptViewModel.roundGroups] to group a
  /// bill preview by order round.
  final String? roundId;
}

/// One order-round's worth of lines on a bill preview, with its own
/// subtotal — see [ReceiptViewModel.roundGroups].
class ReceiptRoundGroup {
  const ReceiptRoundGroup(this.roundNumber, this.lines);

  /// 1-based, in order of first appearance among the receipt's lines.
  final int roundNumber;
  final List<ReceiptLineViewModel> lines;

  double get subtotal => lines.fold(0.0, (sum, l) => sum + l.lineTotal);
}

/// One ticket's (order's) worth of lines on a combined "Pay Bill" receipt,
/// with its own Subtotal/Discount/Total — see [ReceiptViewModel.ticketGroups]
/// and [ReceiptTableGroup]. Unlike [ReceiptRoundGroup] (order-ROUNDS within
/// ONE sale's own receipt), this groups lines from SEVERAL underlying Sales
/// settled together under one bill number, each keeping its own totals so
/// the source of every line stays traceable. [discountAmount] can't be
/// derived from [lines] (an invoice-level discount isn't baked into any one
/// line's [ReceiptLineViewModel.lineTotal]) — always comes from the backend.
class ReceiptTicketGroup {
  const ReceiptTicketGroup({
    required this.ticketNumber,
    required this.lines,
    required this.subtotal,
    required this.discountAmount,
    required this.total,
  });

  /// The order's own invoice number (e.g. "TKT-2026-00073") — renderers
  /// fall back to a generic "Ticket N" label when null.
  final String? ticketNumber;
  final List<ReceiptLineViewModel> lines;
  final double subtotal;
  final double discountAmount;
  final double total;
}

/// One table's worth of ticket groups on a combined MULTI-table bill — see
/// [ReceiptViewModel.tableGroups]. Only set when a bill spans more than one
/// table; a single-table bill uses [ReceiptViewModel.ticketGroups] directly
/// with no table heading.
class ReceiptTableGroup {
  const ReceiptTableGroup({required this.tableNumber, required this.tickets});

  final String? tableNumber;
  final List<ReceiptTicketGroup> tickets;
}

enum ReceiptAdjustmentType { discount, delivery, otherCharge, tax }

extension ReceiptAdjustmentTypeLabel on ReceiptAdjustmentType {
  String labelFrom(ReceiptLabels labels) {
    switch (this) {
      case ReceiptAdjustmentType.discount:
        return labels.discount;
      case ReceiptAdjustmentType.delivery:
        return labels.delivery;
      case ReceiptAdjustmentType.otherCharge:
        return labels.otherCharge;
      case ReceiptAdjustmentType.tax:
        return labels.tax;
    }
  }
}

/// One non-zero row to show between Subtotal and Total. See
/// [ReceiptViewModel.adjustments].
class ReceiptAdjustment {
  const ReceiptAdjustment(this.type, this.amount);

  final ReceiptAdjustmentType type;

  /// Always the positive magnitude — [isSubtraction] says how to sign it.
  final double amount;

  bool get isSubtraction => type == ReceiptAdjustmentType.discount;
}

/// Informational KHR→USD conversion shown after the Paid/Total section on a
/// bill whose own currency is KHR — see [ReceiptViewModel.khrToUsdDisplay].
///
/// Deliberately separate from [ReceiptViewModel.showExchangeRate]/
/// [ReceiptViewModel.khrTotal] (which convert the other direction, USD→KHR,
/// for a USD sale, using the backend-driven/historically-frozen
/// [ReceiptViewModel.exchangeRateKhr]). This one always uses the *live*
/// rate currently saved on-device in Settings
/// (`khrUsdExchangeRateProvider`/[ReceiptViewModel.localKhrUsdRate]), never
/// a historical one, never touches the backend, and never affects
/// [ReceiptViewModel.total]/paidAmount/change/tax/discount — display only.
class KhrUsdExchangeDisplay {
  const KhrUsdExchangeDisplay({
    required this.rateKhrPerUsd,
    required this.usdAmount,
  });

  /// KHR per 1 USD, exactly as entered in Settings.
  final double rateKhrPerUsd;

  /// khrAmount / [rateKhrPerUsd] — informational only, never fed back into
  /// any payment/balance/total calculation.
  final double usdAmount;

  /// "1$ = 4000៛" — no thousands grouping, matching how the rate is typed
  /// into Settings.
  String get rateLine => '1\$ = ${_fmtRate(rateKhrPerUsd)}៛';

  /// "Total $ = 10.00$"
  String get totalLine => 'Total \$ = ${usdAmount.toStringAsFixed(2)}\$';

  static String _fmtRate(double v) =>
      v == v.roundToDouble() ? v.toStringAsFixed(0) : v.toString();

  /// Builds the display info, or `null` when nothing should render: no rate
  /// saved yet, a non-positive rate, or [currencyCode] isn't KHR (already a
  /// USD bill — dividing that by a KHR rate would be nonsensical, and
  /// doubles up with [ReceiptViewModel.showExchangeRate]'s own USD→KHR
  /// line).
  static KhrUsdExchangeDisplay? build({
    required String? currencyCode,
    required double khrAmount,
    required double? rateKhrPerUsd,
  }) {
    if (rateKhrPerUsd == null || rateKhrPerUsd <= 0) return null;
    // KHR is the store's default currency (see currency_utils.dart) — an
    // unset/empty code means KHR, same convention [showExchangeRate] uses.
    final code = (currencyCode == null || currencyCode.isEmpty)
        ? 'KHR'
        : currencyCode.toUpperCase();
    if (code != 'KHR') return null;
    return KhrUsdExchangeDisplay(
      rateKhrPerUsd: rateKhrPerUsd,
      usdAmount: khrAmount / rateKhrPerUsd,
    );
  }
}

/// A fully localized, formatted, print-ready receipt.
class ReceiptViewModel {
  const ReceiptViewModel({
    required this.language,
    required this.businessName,
    this.address,
    this.phone,
    this.website,
    required this.invoiceNumber,
    required this.date,
    required this.time,
    this.cashierName,
    this.customerName,
    this.tableNumber,
    required this.lines,
    this.ticketGroups,
    this.tableGroups,
    required this.subtotal,
    this.discountAmount = 0,
    this.taxAmount = 0,
    this.deliveryCharge = 0,
    this.otherCharge = 0,
    required this.total,
    this.paidAmount = 0,
    this.changeAmount = 0,
    this.currencyCode,
    this.exchangeRateKhr,
    this.localKhrUsdRate,
    this.creditDueAt,
    this.creditStatus,
    this.creditStatusDisplay,
    this.remainingBalance,
    this.qrImageData,
    this.logoUrl,
    required this.footer,
    this.paymentMethodLabel,
    this.labels = ReceiptLabels.fallback,
    this.isBill = false,
    this.isDineIn = false,
    this.orderMode,
    this.redeemedRewardName,
    this.pointsRedeemed = 0,
    this.pointsEarned = 0,
    this.customerLoyaltyPoints,
  });

  final AppLanguage language;
  final String businessName;
  final String? address;
  final String? phone;

  /// Never rendered at all when null/empty — not defaulted to a hardcoded
  /// placeholder.
  final String? website;
  final String invoiceNumber;
  final String date;
  final String time;
  final String? cashierName;
  final String? customerName;
  final String? tableNumber;
  final List<ReceiptLineViewModel> lines;

  /// Per-order breakdown of [lines] for a combined "Pay Bill" receipt (see
  /// [ReceiptTicketGroup]). Null renders [lines] flat (or via
  /// [roundGroups]), same as before this existed. Mutually exclusive with
  /// [tableGroups] — a multi-table bill sets that instead, nesting ticket
  /// groups per table.
  final List<ReceiptTicketGroup>? ticketGroups;

  /// Per-table breakdown of a combined MULTI-table bill — each table's own
  /// [ReceiptTicketGroup]s under a table heading. Takes precedence over
  /// [ticketGroups]/[roundGroups] in every renderer when non-null.
  final List<ReceiptTableGroup>? tableGroups;
  final double subtotal;
  final double discountAmount;
  final double taxAmount;
  final double deliveryCharge;
  final double otherCharge;
  final double total;
  final double paidAmount;
  final double changeAmount;
  final String? currencyCode;
  final double? exchangeRateKhr;

  /// KHR per 1 USD as saved on this device in Settings — display-only, used
  /// solely by [khrToUsdDisplay]. Distinct from [exchangeRateKhr], which is
  /// the backend-driven rate a USD sale's KHR total is converted with.
  final double? localKhrUsdRate;

  /// Credit ("pay later") sale fields — all null for a sale that was never a
  /// credit sale, in which case every renderer omits the credit block. See
  /// `ReceiptResponse.creditDueAt`/`creditStatus`/`remainingBalance`.
  final String? creditDueAt;
  final String? creditStatus;

  /// [creditStatus] already localized (e.g. "Partially paid") for display.
  final String? creditStatusDisplay;
  final double? remainingBalance;
  final String? qrImageData;
  final String? logoUrl;
  final String footer;
  final String? paymentMethodLabel;
  final ReceiptLabels labels;

  /// True for a pre-payment "bill/check" printed from a held ticket before
  /// any payment exists (see `held_tickets_screen.dart`'s `_buildBillReceipt`)
  /// — false (the default) for every other receipt, including the actual
  /// paid receipt for the same sale once it's charged. Every renderer
  /// (on-screen preview, PDF, ESC/POS, Khmer bitmap) reads this to replace
  /// the Paid/Cash Received/Change section with an explicit "UNPAID" notice
  /// instead of printing e.g. "Paid: $0", which reads as if $0 was already
  /// settled rather than nothing having been paid at all.
  final bool isBill;

  /// True when this order has a table (dine-in) — used on a pre-payment
  /// bill ([isBill]) to show a prominent "TABLE T05 / DINE IN" block so the
  /// cashier can identify the order at a glance. Not rendered on a normal
  /// paid receipt, whose existing (smaller) table row is unchanged.
  final bool isDineIn;

  /// How this order is served — Dine In, Takeaway or Delivery. Printed as
  /// an explicit "Order Type" row on the pre-payment bill, the paid receipt
  /// AND a reprint from the receipts history, so the same sale is always
  /// identifiable the same way no matter which document is in hand. Null
  /// only for an old sale (or a session bill) that carries no order type at
  /// all, in which case every renderer omits the row rather than guessing
  /// "Dine In".
  final OrderMode? orderMode;

  /// [orderMode] already localized for display — resolved here rather than
  /// in each renderer, same reasoning as [creditStatusDisplay]. Null when
  /// [orderMode] is null, which is what the renderers key off.
  String? get orderModeLabel =>
      orderMode == null ? null : labels.orderModeLabel(orderMode!);

  /// The reward redeemed on this sale, if any — printed under the totals
  /// alongside [pointsRedeemed]/[pointsEarned]/[customerLoyaltyPoints].
  /// Null/zero for a sale with no customer or no loyalty activity, in which
  /// case every renderer omits the section entirely rather than printing
  /// zeroed-out loyalty lines. Ported from frontend-flutter-pos's
  /// ReceiptViewModel of the same name.
  final String? redeemedRewardName;
  final int pointsRedeemed;

  /// Points earned by this specific sale — only meaningful on the actual
  /// paid receipt, never on a pre-payment [isBill] preview.
  final int pointsEarned;

  /// The customer's points balance right after this sale settled — null if
  /// no customer is attached.
  final int? customerLoyaltyPoints;

  /// True once there's anything loyalty-related worth printing — a single
  /// switch every renderer uses instead of each re-deriving the same
  /// "any of these four fields non-empty" check.
  bool get hasLoyaltyActivity =>
      customerLoyaltyPoints != null && (pointsEarned > 0 || pointsRedeemed > 0);

  /// Whether this receipt has any Khmer text in it (Khmer UI language, or a
  /// Khmer-only line/customer/business name) — used by Day 14's printing
  /// pipeline to decide whether to fall back to bitmap rendering.
  bool get containsKhmer => language.isKhmer || containsKhmerText(_allText);

  /// Every free-text field that can end up visible on a printed receipt,
  /// across every renderer this class feeds ([ReceiptContent] on-screen
  /// widget, [PrintService]'s native-`pw.Text` PDF path, and
  /// [EscPosReceiptBuilder]'s native-text thermal path) — the single
  /// collection [containsKhmer] scans, traced directly against those three
  /// renderers rather than guessed: every `String`/`String?` field this
  /// class carries that shows up as visible text in at least one of them
  /// belongs here, regardless of whether it "should" be English or Khmer.
  /// Same field list as frontend-flutter-pos.
  ///
  /// Deliberately excludes: [invoiceNumber]/[date]/[time] (system-
  /// generated/computed — `date`/`time` are built from `int.padLeft` with
  /// fixed ASCII separators, see `receipt_date_format.dart`; `invoiceNumber`
  /// is a backend-generated sequential code — none of these are free text a
  /// user can type Khmer into), every numeric amount, [qrImageData] (a data
  /// URI encoding a QR raster image, never rendered as visible text),
  /// [logoUrl] (a URL, not printed text), and [currencyCode] (a fixed code
  /// like `"USD"`, not free text). [labels]' own strings are excluded too —
  /// they're derived purely from [language], already covered by the
  /// `language.isKhmer` half of [containsKhmer].
  String get _allText => [
    businessName,
    address,
    phone,
    website,
    cashierName,
    customerName,
    tableNumber,
    footer,
    paymentMethodLabel,
    creditStatusDisplay,
    for (final l in lines) ...[l.name, l.modifierSummary, l.note],
  ].whereType<String>().join();

  /// [lines] grouped by the QR self-order round each came from — only for a
  /// pre-payment bill ([isBill]) whose lines span at least two distinct
  /// rounds. Null otherwise, so every renderer falls back to the flat
  /// [lines] list unchanged (a single-round or non-QR bill has nothing to
  /// group). Lines with no [ReceiptLineViewModel.roundId] all share one
  /// implicit "no round" bucket.
  List<ReceiptRoundGroup>? get roundGroups {
    if (!isBill || lines.isEmpty) return null;
    final Map<String, List<ReceiptLineViewModel>> byRound = {};
    final List<String> order = [];
    for (final line in lines) {
      final key = line.roundId ?? '';
      if (!byRound.containsKey(key)) {
        byRound[key] = [];
        order.add(key);
      }
      byRound[key]!.add(line);
    }
    if (order.length < 2) return null;
    return [
      for (var i = 0; i < order.length; i++)
        ReceiptRoundGroup(i + 1, byRound[order[i]]!),
    ];
  }

  bool get showExchangeRate =>
      (exchangeRateKhr ?? 0) > 0 && currencyCode?.toUpperCase() != 'KHR';

  double get khrTotal => total * (exchangeRateKhr ?? 0);

  /// The informational "1$ = 4000៛ / Total $ = …" block for a KHR bill — null
  /// (nothing rendered) unless [localKhrUsdRate] is set and this bill is in
  /// KHR. See [KhrUsdExchangeDisplay].
  KhrUsdExchangeDisplay? get khrToUsdDisplay => KhrUsdExchangeDisplay.build(
    currencyCode: currencyCode,
    khrAmount: total,
    rateKhrPerUsd: localKhrUsdRate,
  );

  String fmt(double amount) => formatAmount(amount, currencyCode);

  /// Non-zero financial adjustment rows to show between Subtotal and
  /// Total, in display order (discount, delivery, other/service charge,
  /// tax) — the single source of truth for "which rows, in what order,
  /// hidden when zero".
  List<ReceiptAdjustment> get adjustments => [
    if (discountAmount > 0)
      ReceiptAdjustment(ReceiptAdjustmentType.discount, discountAmount),
    if (deliveryCharge > 0)
      ReceiptAdjustment(ReceiptAdjustmentType.delivery, deliveryCharge),
    if (otherCharge > 0)
      ReceiptAdjustment(ReceiptAdjustmentType.otherCharge, otherCharge),
    if (taxAmount > 0) ReceiptAdjustment(ReceiptAdjustmentType.tax, taxAmount),
  ];

  /// Formats [adjustment]'s amount with the correct sign placement — a
  /// discount renders as e.g. "-$1.00" (minus before the currency symbol).
  String fmtAdjustment(ReceiptAdjustment adjustment) => adjustment.isSubtraction
      ? '-${fmt(adjustment.amount)}'
      : fmt(adjustment.amount);

  /// Groups a riel amount with thousands separators and no decimals
  /// (e.g. 82000 -> "82,000"), since riel is never quoted in cents.
  static String khrGroup(num v) {
    final s = v.round().toString();
    final buf = StringBuffer();
    for (int i = 0; i < s.length; i++) {
      if (i > 0 && (s.length - i) % 3 == 0) buf.write(',');
      buf.write(s[i]);
    }
    return buf.toString();
  }

  /// Builds a [ReceiptViewModel] from the backend's persisted receipt
  /// (`GET /api/pos/sales/{id}/receipt`), used for `ReceiptsScreen`.
  ///
  /// [exchangeRateKhrFallback] is used only when the sale has no frozen
  /// `exchangeRateKhr` of its own (a sale created before that field existed)
  /// — the caller passes the live tender rate. [localKhrUsdRate] is the
  /// device's display-only KHR→USD rate (see [khrToUsdDisplay]).
  factory ReceiptViewModel.fromReceiptResponse(
    ReceiptResponse r,
    AppLanguage language,
    AppLocalizations l10n, {
    double? exchangeRateKhrFallback,
    double? localKhrUsdRate,
  }) {
    // r.createdAt is an Instant serialized via Instant.toString() — always
    // UTC with a trailing 'Z'. parseBackendTimestamp converts to local
    // time exactly once; slicing the raw string's characters would display
    // UTC calendar/clock values mislabeled as local time.
    final createdAtLocal = parseBackendTimestamp(r.createdAt);
    return ReceiptViewModel(
      language: language,
      businessName: r.businessName ?? r.storeName ?? l10n.appName,
      address: r.address,
      phone: r.phone,
      website: r.website,
      invoiceNumber: r.saleNumber ?? '#${r.saleId}',
      date: createdAtLocal != null
          ? formatReceiptDate(createdAtLocal)
          : (r.createdAt ?? ''),
      time: createdAtLocal != null ? formatReceiptTime(createdAtLocal) : '',
      cashierName: r.cashierName,
      customerName: r.customerName,
      tableNumber: r.tableNumber,
      // Order type straight off the sale, so a reprint/PDF/thermal copy of
      // the same sale always shows the same Dine In / Takeaway / Delivery.
      orderMode: orderModeFromBackend(r.orderMode),
      lines: r.lines
          .map(
            (line) => ReceiptLineViewModel(
              name: line.localizedName(language),
              qty: line.qty,
              unitPrice: line.unitPrice,
              lineTotal: line.lineTotal,
              basePrice: line.basePrice,
              modifierAmount: line.modifierAmount,
              modifierSummary: line.modifierSummary,
            ),
          )
          .toList(),
      subtotal: r.subtotal,
      discountAmount: r.discountAmount,
      taxAmount: r.taxAmount,
      deliveryCharge: r.deliveryCharge,
      otherCharge: r.otherCharge,
      total: r.total,
      paidAmount: r.paidAmount,
      changeAmount: r.changeAmount,
      currencyCode: r.currency,
      exchangeRateKhr: r.exchangeRateKhr ?? exchangeRateKhrFallback,
      localKhrUsdRate: localKhrUsdRate,
      qrImageData: r.qrImageData,
      logoUrl: r.logoUrl,
      footer: (r.footer != null && r.footer!.isNotEmpty)
          ? r.footer!
          : l10n.receiptThankYou,
      paymentMethodLabel: r.payments.isNotEmpty
          ? r.payments.first.method
          : null,
      labels: ReceiptLabels.fromL10n(l10n),
      creditDueAt: () {
        final dt = parseBackendTimestamp(r.creditDueAt);
        return dt != null ? formatReceiptDate(dt) : null;
      }(),
      creditStatus: r.creditStatus,
      creditStatusDisplay: r.creditStatus != null
          ? creditStatusLabel(l10n, r.creditStatus)
          : null,
      remainingBalance: r.remainingBalance,
      redeemedRewardName: r.redeemedRewardName,
      pointsRedeemed: r.pointsRedeemed,
      pointsEarned: r.pointsEarned,
      customerLoyaltyPoints: r.customerLoyaltyPoints,
    );
  }

  /// Builds a [ReceiptViewModel] straight from the in-progress cart, used
  /// by `ReceiptPreviewScreen` for the immediate post-sale preview, before
  /// the backend receipt has necessarily been fetched.
  factory ReceiptViewModel.fromCart({
    required AppLanguage language,
    required AppLocalizations l10n,
    required double total,
    double subtotal = 0,
    double discountAmount = 0,
    double taxAmount = 0,
    double deliveryCharge = 0,
    double otherCharge = 0,
    required List<CartItem> items,
    required double paidAmount,
    double changeAmount = 0,
    String? invoiceNumber,
    String cashierName = '',
    String? businessName,
    String? businessAddress,
    String? businessPhone,
    String? website,
    String? currency,
    String? footer,
    String? saleDate,
    String? saleTime,
    String? tableNumber,
    String? qrImageData,
    double? exchangeRateKhr,
    double? localKhrUsdRate,
    String? paymentMethodLabel,
    bool isBill = false,
    bool isDineIn = false,
    OrderMode? orderMode,
    String? redeemedRewardName,
    int pointsRedeemed = 0,
    int pointsEarned = 0,
    int? customerLoyaltyPoints,
  }) {
    final computedSubtotal = subtotal > 0
        ? subtotal
        : items.fold(0.0, (s, i) => s + i.lineTotal);
    return ReceiptViewModel(
      language: language,
      businessName: businessName ?? l10n.appName,
      address: businessAddress,
      phone: businessPhone,
      website: website,
      invoiceNumber: invoiceNumber ?? 'N/A',
      isBill: isBill,
      isDineIn: isDineIn,
      orderMode: orderMode,
      redeemedRewardName: redeemedRewardName,
      pointsRedeemed: pointsRedeemed,
      pointsEarned: pointsEarned,
      customerLoyaltyPoints: customerLoyaltyPoints,
      date: saleDate ?? '',
      time: saleTime ?? '',
      cashierName: cashierName.isNotEmpty ? cashierName : null,
      tableNumber: tableNumber,
      lines: items
          .map(
            (item) => ReceiptLineViewModel(
              name: item.product.localizedName(language),
              qty: item.qty.toDouble(),
              unitPrice: item.product.price,
              lineTotal: item.lineTotal,
              basePrice: item.product.price,
              modifierAmount: item.modifierPriceDelta,
              modifierSummary: item.modifierSummaryText.isEmpty
                  ? null
                  : item.modifierSummaryText,
              note: item.note,
              roundId: item.roundId,
            ),
          )
          .toList(),
      subtotal: computedSubtotal,
      discountAmount: discountAmount,
      taxAmount: taxAmount,
      deliveryCharge: deliveryCharge,
      otherCharge: otherCharge,
      total: total,
      paidAmount: paidAmount,
      changeAmount: changeAmount,
      currencyCode: currency,
      exchangeRateKhr: exchangeRateKhr,
      localKhrUsdRate: localKhrUsdRate,
      qrImageData: qrImageData,
      footer: (footer != null && footer.isNotEmpty)
          ? footer
          : l10n.receiptThankYou,
      paymentMethodLabel: paymentMethodLabel,
      labels: ReceiptLabels.fromL10n(l10n),
    );
  }

  /// Builds a [ReceiptViewModel] from a table dining session's combined
  /// open bill — every billable item from every order (Sale) in the
  /// session, already aggregated server-side (see
  /// `DiningSessionDtos.OpenBill`/`BillReceiptResponse`/
  /// `CreditReceiptResponse`, all of which carry this same [items] shape).
  ///
  /// Used for both: a pre-payment "Bill Before Payment" preview of a table
  /// session (pass the session's own `openBill.items`, `isBill: true`,
  /// `paidAmount: 0`), and the final receipt after a session-level payment
  /// or credit conversion (pass the settlement response's own `items`,
  /// which is the authoritative combined document — never re-derived from
  /// only the first Sale, and never requiring a follow-up
  /// `GET /sales/{id}/receipt` fetch, since there is no longer one single
  /// Sale this payment was "for").
  ///
  /// [lines] always carries every order's items flattened into one list
  /// (used for Khmer-text detection and as the flat fallback). When
  /// [tickets] is given, the receipt additionally groups those lines per
  /// originating order ([ticketGroups]) so each keeps its own
  /// Subtotal/Discount/Total; when [tableSections] is given (a combined
  /// MULTI-table bill), it groups per table instead ([tableGroups]), each
  /// table nesting its own tickets — [tickets] is ignored in that case.
  factory ReceiptViewModel.fromSessionBill({
    required AppLanguage language,
    required AppLocalizations l10n,
    required List<DiningSessionBillItem> items,
    List<BillTicketSummary>? tickets,
    List<TableBillSection>? tableSections,
    required double subtotal,
    double discountAmount = 0,
    double taxAmount = 0,
    required double total,
    double paidAmount = 0,
    double changeAmount = 0,
    String? invoiceNumber,
    String cashierName = '',
    String? businessName,
    String? businessAddress,
    String? businessPhone,
    String? website,
    String? currency,
    String? saleDate,
    String? saleTime,
    String? tableNumber,
    double? exchangeRateKhr,
    double? localKhrUsdRate,
    String? paymentMethodLabel,
    bool isBill = false,
    bool isDineIn = false,
    OrderMode? orderMode,
    // ── Customer loyalty (see SaleService#applyRewardAcrossBill,
    // DiningSessionDtos.BillReceiptResponse/CombinedBillReceiptResponse) —
    // all default to "nothing redeemed/earned" so a bill with no customer
    // attached (still the common case) renders exactly as before this
    // existed. ──
    String? redeemedRewardName,
    int pointsRedeemed = 0,
    int pointsEarned = 0,
    int? customerLoyaltyPoints,
    // The customer this bill was billed to, if any — a table sale never
    // requires one. Null prints no "Customer" line.
    String? customerName,
  }) {
    return ReceiptViewModel(
      language: language,
      businessName: businessName ?? l10n.appName,
      address: businessAddress,
      phone: businessPhone,
      website: website,
      invoiceNumber: invoiceNumber ?? 'N/A',
      isBill: isBill,
      isDineIn: isDineIn,
      orderMode: orderMode,
      redeemedRewardName: redeemedRewardName,
      pointsRedeemed: pointsRedeemed,
      pointsEarned: pointsEarned,
      customerLoyaltyPoints: customerLoyaltyPoints,
      customerName: customerName,
      date: saleDate ?? '',
      time: saleTime ?? '',
      cashierName: cashierName.isNotEmpty ? cashierName : null,
      tableNumber: tableNumber,
      lines: items.map(_sessionBillLine).toList(),
      ticketGroups:
          tableSections == null && tickets != null && tickets.isNotEmpty
          ? tickets.map(_sessionBillTicketGroup).toList()
          : null,
      tableGroups: tableSections != null && tableSections.isNotEmpty
          ? tableSections
                .map(
                  (section) => ReceiptTableGroup(
                    tableNumber: section.tableNumber,
                    tickets: section.tickets
                        .map(_sessionBillTicketGroup)
                        .toList(),
                  ),
                )
                .toList()
          : null,
      subtotal: subtotal,
      discountAmount: discountAmount,
      taxAmount: taxAmount,
      total: total,
      paidAmount: paidAmount,
      changeAmount: changeAmount,
      currencyCode: currency,
      exchangeRateKhr: exchangeRateKhr,
      localKhrUsdRate: localKhrUsdRate,
      footer: l10n.receiptThankYou,
      paymentMethodLabel: paymentMethodLabel,
      labels: ReceiptLabels.fromL10n(l10n),
    );
  }
}

/// One combined-bill line — shared by [ReceiptViewModel.lines] (the flat list)
/// and every [ReceiptTicketGroup]'s own lines, so a line built once renders
/// identically wherever it appears.
///
/// Only the English name is available here — the backend's combined-bill DTO
/// (`DiningSessionDtos.BillItem`) carries `productNameEn` only, unlike a
/// single Sale's receipt line, which resolves the active UI language.
ReceiptLineViewModel _sessionBillLine(DiningSessionBillItem item) =>
    ReceiptLineViewModel(
      name: item.productNameEn ?? '',
      qty: item.quantity,
      unitPrice: item.unitPrice,
      lineTotal: item.lineTotal,
      modifierSummary: item.modifierSummary,
      note: item.note,
    );

ReceiptTicketGroup _sessionBillTicketGroup(BillTicketSummary ticket) =>
    ReceiptTicketGroup(
      ticketNumber: ticket.saleNumber,
      lines: ticket.items.map(_sessionBillLine).toList(),
      subtotal: ticket.subtotal,
      discountAmount: ticket.discountAmount,
      total: ticket.grandTotal,
    );
