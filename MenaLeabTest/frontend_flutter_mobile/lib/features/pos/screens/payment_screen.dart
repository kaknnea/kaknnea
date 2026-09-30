import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../core/config/app_config.dart';
import '../../../core/config/currency_utils.dart';
import '../../../core/config/pos_theme.dart';
import '../../../core/providers/language_provider.dart';
import '../../../core/providers/currency_provider.dart';
import '../../../core/providers/khr_usd_exchange_rate_provider.dart';
import '../../../core/utils/l10n_extensions.dart';
import '../../../core/utils/receipt_date_format.dart';
import '../../../l10n/generated/app_localizations.dart';
import '../models/cart_models.dart';
import '../models/dining_session_models.dart';
import '../providers/cart_provider.dart';
import '../providers/customer_display_provider.dart';
import '../providers/customer_provider.dart';
import '../providers/dining_session_provider.dart';
import '../providers/held_ticket_provider.dart';
import '../services/dining_session_service.dart';
import '../services/print_service.dart';
import '../services/printing/receipt_view_model.dart';
import '../services/sale_service.dart';
import '../services/settings_service.dart';
import '../utils/auto_print_runner.dart';
import '../utils/credit_status.dart';
import 'customer_picker_screen.dart';
import 'receipt_preview_screen.dart';
import 'reward_picker_screen.dart';

// ═══════════════════════════════════════════════════════════════════
// Enums — ported from `frontend-flutter-pos/lib/features/pos/screens/
// payment_screen.dart` verbatim (PaymentMethod, SplitRow/SplitStatus,
// paymentRequestEntry).
// ═══════════════════════════════════════════════════════════════════
enum PaymentState { idle, splitting, completed, failed }

/// Where the post-payment auto-print attempt is. Anything but [idle] blocks
/// leaving the completed screen (the print needs this screen mounted); only
/// [printing] shows "Printing…", so a sale with auto-print off doesn't flash
/// it.
enum _AutoPrintPhase { idle, checking, printing }

enum PaymentMethod {
  cash,
  card,
  aba,
  khqr,
  bankTransfer,
  wing,
  acleda,
  check,
  other,
}

extension PaymentMethodX on PaymentMethod {
  String label(AppLocalizations l10n) {
    switch (this) {
      case PaymentMethod.cash:
        return l10n.cartCash;
      case PaymentMethod.card:
        return l10n.cartCard;
      case PaymentMethod.aba:
        return l10n.paymentScreenMethodAba;
      case PaymentMethod.khqr:
        return l10n.cartKhqr;
      case PaymentMethod.bankTransfer:
        return l10n.paymentScreenMethodBankTransfer;
      case PaymentMethod.wing:
        return l10n.paymentScreenMethodWing;
      case PaymentMethod.acleda:
        return l10n.paymentScreenMethodAcleda;
      case PaymentMethod.check:
        return l10n.paymentScreenMethodCheck;
      case PaymentMethod.other:
        return l10n.paymentScreenMethodOther;
    }
  }

  String get code {
    switch (this) {
      case PaymentMethod.cash:
        return 'CASH';
      case PaymentMethod.card:
        return 'CARD';
      case PaymentMethod.aba:
        return 'ABA';
      case PaymentMethod.khqr:
        return 'KHQR';
      case PaymentMethod.bankTransfer:
        return 'BANK_TRANSFER';
      case PaymentMethod.wing:
        return 'WING';
      case PaymentMethod.acleda:
        return 'ACLEDA';
      case PaymentMethod.check:
        return 'CHECK';
      case PaymentMethod.other:
        return 'OTHER';
    }
  }

  IconData get icon {
    switch (this) {
      case PaymentMethod.cash:
        return Icons.money;
      case PaymentMethod.card:
        return Icons.credit_card;
      case PaymentMethod.aba:
        return Icons.phone_android;
      case PaymentMethod.khqr:
        return Icons.qr_code;
      case PaymentMethod.bankTransfer:
        return Icons.account_balance;
      case PaymentMethod.wing:
        return Icons.phone_iphone;
      case PaymentMethod.acleda:
        return Icons.account_balance;
      case PaymentMethod.check:
        return Icons.receipt;
      case PaymentMethod.other:
        return Icons.payment;
    }
  }

  Color get color {
    switch (this) {
      case PaymentMethod.cash:
        return const Color(0xFF4CAF50);
      case PaymentMethod.card:
        return const Color(0xFF2196F3);
      case PaymentMethod.aba:
        return const Color(0xFFE91E63);
      case PaymentMethod.khqr:
        return const Color(0xFF9C27B0);
      case PaymentMethod.bankTransfer:
        return const Color(0xFF607D8B);
      case PaymentMethod.wing:
        return const Color(0xFFFF5722);
      case PaymentMethod.acleda:
        return const Color(0xFF795548);
      case PaymentMethod.check:
        return const Color(0xFFFF9800);
      case PaymentMethod.other:
        return const Color(0xFF9E9E9E);
    }
  }

  /// Inverse of [code] — resolves a backend payment-method string (e.g. a
  /// receipt's stored method) back to the enum, case-insensitively. Anything
  /// unrecognised maps to [PaymentMethod.other] rather than throwing, so a
  /// legacy/unknown method still displays.
  static PaymentMethod fromCode(String code) {
    switch (code.toUpperCase()) {
      case 'CASH':
        return PaymentMethod.cash;
      case 'CARD':
        return PaymentMethod.card;
      case 'ABA':
        return PaymentMethod.aba;
      case 'KHQR':
        return PaymentMethod.khqr;
      case 'BANK_TRANSFER':
        return PaymentMethod.bankTransfer;
      case 'WING':
        return PaymentMethod.wing;
      case 'ACLEDA':
        return PaymentMethod.acleda;
      case 'CHECK':
        return PaymentMethod.check;
      default:
        return PaymentMethod.other;
    }
  }
}

enum SplitStatus { pending, authorizing, authorized, failed }

/// A single split row in the payment workflow.
class SplitRow {
  int id;
  PaymentMethod method;
  double amount;
  SplitStatus status;

  SplitRow({
    required this.id,
    this.method = PaymentMethod.cash,
    this.amount = 0,
    this.status = SplitStatus.pending,
  });
}

/// Amount to actually send to the backend for one authorized payment split.
/// [split.amount] is the amount APPLIED to the sale — for cash it's capped
/// at the total (see `_chargeCash`) so it never overshoots on screen. For a
/// cash split, [cashReceived] is what the customer actually tendered; when
/// that's more than what was applied, this sends the tendered amount
/// instead, so the backend's own `appliedAmount = min(requestTotal,
/// remaining)` / `changeAmount = requestTotal - appliedAmount` computes the
/// customer's real change.
Map<String, dynamic> paymentRequestEntry(SplitRow split, double? cashReceived) {
  final tendered = split.method == PaymentMethod.cash ? cashReceived : null;
  final amount = (tendered != null && tendered > split.amount)
      ? tendered
      : split.amount;
  return {'method': split.method.code, 'amount': amount};
}

// ═══════════════════════════════════════════════════════════════════
// Screen
// ═══════════════════════════════════════════════════════════════════

/// ADAPTED from `frontend-flutter-pos/lib/features/pos/screens/
/// payment_screen.dart` — the enums above, split arithmetic
/// (`_rebalance`/`_increaseSplits`/`_decreaseSplits`), the `_clientRef`
/// idempotency pattern, dual-currency cash tender (`_convert`/`_rates`/
/// `_changeDue`/`_amountShort`), and `_submitSaleToBackend`'s core sequence
/// are all COPY/ADAPT NEARLY EXACTLY. The 2-column desktop `Row` (cart
/// items | payment panel) is MOBILE UI REIMPLEMENT'd as a single vertical
/// `Column`/`ListView`.
///
/// Two things source's screen does that this one deliberately doesn't,
/// none of them silent — see `_submitSaleToBackend`'s doc comment for why:
/// the waiting-tickets queue board save (dropped, Day 9), and the in-screen
/// receipt fetch (the Print Receipt button opens `ReceiptPreviewScreen`
/// instead). Auto-print after payment IS ported — see `_runAutoPrint`. The paired
/// customer-facing display broadcast (`customerDisplayProvider`) IS ported
/// — see `initState`, `_broadcastSplitUpdate`, `_submitSaleToBackend`, and
/// `_newSale` below — it stays a fire-and-forget no-op whenever no display
/// session is active, so it can never block or break checkout.
///
/// ADDED (this session): "Pay Later / Credit" (`_startCreditSale`/
/// `_showCreditSaleDialog`/`_submitCreditSale`) — this was missing
/// entirely from the initial port; the earlier Credit/Pay-Later work in
/// this app only covered *repaying* an existing credit sale (customer
/// detail screen), never *creating* one at checkout. COPY/ADAPT NEARLY
/// EXACTLY from source, including requiring a customer be attached first
/// (a credit sale needs someone to owe the balance to) and `_buildCompleted`'s
/// `status == 'CREDIT'` branch (status/due-date instead of a payment
/// breakdown, since nothing was actually paid).
class PaymentScreen extends ConsumerStatefulWidget {
  final double total;
  final List<Map<String, dynamic>>? saleLines;
  final int? customerId;
  final int? tableId;
  final int waitingNumber;

  /// Backend id of the held ticket this cart was resumed from, if any —
  /// once payment succeeds, that ticket is released (see
  /// `_submitSaleToBackend`) so it doesn't linger as a phantom
  /// in-progress entry that can never be resumed again. Always null
  /// alongside [sessionId] — a session settlement never goes through the
  /// per-Sale held-ticket release path (see [sessionId]'s doc comment).
  final int? heldTicketId;

  /// When set, this screen settles a table's whole open dining-session bill
  /// instead of a single Sale: [_submitSaleToBackend]/[_submitCreditSale]
  /// route to `DiningSessionsNotifier.payOpenBill`/`.creditOpenBill`
  /// (`POST /api/pos/dining-sessions/{id}/pay|credit`) rather than the
  /// normal create-Sale -> pay/credit -> release-held-ticket flow — see
  /// `dining_session_ticket_card.dart`, the only place that sets this.
  /// [total]/[customerId] still mean the same thing (the session's combined
  /// `openBill.grandTotal`, and the customer to credit the whole bill to),
  /// so every existing cash/split/credit UI on this screen is reused
  /// unchanged; only the backend submission and completed-screen receipt
  /// differ. [waitingNumber]/[heldTicketId] are not meaningful for a
  /// session (there is no single local cart/ticket this settles) and are
  /// ignored — see the `sessionId != null` guards around their usage below.
  final int? sessionId;

  /// When set (instead of [sessionId]), this screen settles SEVERAL tables'
  /// open dining-session bills together as one combined payment —
  /// [_submitSessionPayment] routes to [DiningSessionsNotifier.payCombined]
  /// (`POST /api/pos/dining-sessions/pay-combined`) and
  /// [_submitCreditSale] to [DiningSessionsNotifier.creditCombined] (`POST
  /// /api/pos/dining-sessions/credit-combined`), rather than the
  /// single-session `payOpenBill`/`creditOpenBill`. Always at least two ids;
  /// never set alongside [sessionId] (single vs. combined are mutually
  /// exclusive — see `held_tickets_screen.dart`'s combine-mode picker, the
  /// only place that sets this). Every other session-mode UI path
  /// ([_isSessionMode]) is shared unchanged with the single-session case.
  final List<int>? sessionIds;

  /// The combined bill's actual line items — used only to build the
  /// printed/on-screen receipt after a session settlement completes (see
  /// [_completedSessionItems]); this screen otherwise never reads from
  /// `cartProvider` for totals in session mode, since [total] already is
  /// the session's own `openBill.grandTotal`. Always set alongside
  /// [sessionId] — see `dining_session_ticket_card.dart`, the only place
  /// that sets both together.
  final List<DiningSessionBillItem>? sessionItems;

  /// The session bill's pre-tax subtotal — what a PERCENT reward's discount
  /// and a reward's minimum-order requirement must be resolved against
  /// (mirrors the backend's `applyRewardAcrossBill`, which uses the bill's
  /// combined subtotal). [total] can't stand in: it's the tax-inclusive
  /// grand total, so a percent reward would come out too big and a
  /// minimum-order check would pass when the backend would reject it.
  /// Always set alongside [sessionId].
  final double? sessionSubtotal;

  /// True when [customerId] was chosen deliberately BEFORE this screen opened
  /// and must not be changed here — a table's "Credit" button picks who owes
  /// the bill first (`DiningSessionTicketCard._openSessionCredit`), so the
  /// customer button that a plain "Pay Bill" offers is hidden. Defaults to
  /// false, which is Pay Bill: the customer is only the first ticket's, and
  /// staff may replace it.
  final bool customerLocked;

  const PaymentScreen({
    super.key,
    required this.total,
    this.saleLines,
    this.customerId,
    this.tableId,
    required this.waitingNumber,
    this.heldTicketId,
    this.sessionId,
    this.sessionIds,
    this.sessionItems,
    this.sessionSubtotal,
    this.customerLocked = false,
  });

  @override
  ConsumerState<PaymentScreen> createState() => _PaymentScreenState();
}

class _PaymentScreenState extends ConsumerState<PaymentScreen> {
  PaymentState _paymentState = PaymentState.idle;

  /// The actual amount due right now — starts as [PaymentScreen.total] but
  /// redeeming/clearing a loyalty reward happens ON this screen, after that
  /// snapshot was taken (see `_buildLoyaltySection`), so it's adjusted in
  /// place rather than re-read from `widget.total` everywhere. Without
  /// this, the Total Due figure, quick-cash buttons, and split amounts
  /// would all silently ignore a reward applied here.
  late double _displayTotal;

  /// The customer this payment/redemption is actually for — starts as
  /// [PaymentScreen.customerId] (for a single-sale checkout, set by the
  /// cart's own customer picker well before reaching this screen; for a
  /// dining-session bill, the FIRST ticket on the table that has a customer,
  /// if any). On a single table's Pay Bill ([_canPickCustomer]) the customer
  /// button ([_buildSessionCustomerButton]) can replace it — whether or not
  /// a ticket already had one — and the picked customer then overrides the
  /// customer of EVERY ticket on the bill when the payment goes through
  /// (`POST /api/pos/dining-sessions/{id}/pay`), earning the whole bill's
  /// loyalty points and paying for any reward. Leaving it alone keeps the
  /// tickets' customers exactly as they were.
  int? _effectiveCustomerId;

  List<SplitRow> _splits = [];
  int _splitCount = 1;
  int _processingIndex = -1;

  SaleResponse? _completedSale;
  bool _isSubmitting = false;
  String _currency = 'KHR';

  /// Set only for a session-level payment/credit (`widget.sessionId !=
  /// null`) — the combined bill's line items/subtotal/tax from the
  /// settlement response, used to build the printed/on-screen receipt (see
  /// the "View Receipt"/Print button) without ever fetching `GET
  /// /sales/{id}/receipt` for a single Sale, since a session settlement
  /// has no single Sale to fetch that for.
  List<DiningSessionBillItem>? _completedSessionItems;

  /// [_completedSessionItems] grouped by underlying ticket — set for a
  /// single-session settlement so the receipt shows each ticket's own
  /// Subtotal/Discount/Total. Null for a combined multi-table settlement,
  /// which sets [_completedTableSections] instead.
  List<BillTicketSummary>? _completedTickets;

  /// A combined multi-table settlement's per-table breakdown — each table's
  /// own items/totals under its own heading, with its tickets kept
  /// distinct. Takes precedence over [_completedTickets] when set.
  List<TableBillSection>? _completedTableSections;
  double _completedSessionSubtotal = 0;
  double _completedSessionTaxAmount = 0;

  /// Customer loyalty on a session-level bill payment — see
  /// `_buildLoyaltySection`'s doc comment for why this is tracked locally
  /// rather than through [cartProvider] like the single-sale path.
  int? _sessionRedeemedRewardId;
  String? _sessionRedeemedRewardName;
  double _sessionRewardDiscountAmount = 0;

  /// A session/combined bill's tax and its discount (the tickets' own
  /// discounts, not the reward) — session mode has no cart to price them
  /// from, so they come from the backend's bill preview ([_refreshSessionBill]).
  double _sessionTaxAmount = 0;
  double _sessionDiscountAmount = 0;
  double _completedSessionDiscountAmount = 0;
  String? _completedSessionRedeemedRewardName;
  int _completedSessionPointsRedeemed = 0;
  int _completedSessionPointsEarned = 0;
  int? _completedSessionCustomerLoyaltyPoints;

  /// The customer this session bill was billed to, if any — a table sale
  /// never requires one. Null means no "Customer" line on the receipt.
  String? _completedSessionCustomerName;

  _AutoPrintPhase _autoPrintPhase = _AutoPrintPhase.idle;
  bool get _autoPrintBusy => _autoPrintPhase != _AutoPrintPhase.idle;

  /// True for either a single-session or a combined-session settlement —
  /// every UI branch that only cares "is this a session settlement, not a
  /// walk-in Sale" (receipt/print source, waiting-number badge, credit
  /// eligibility) should check this rather than [PaymentScreen.sessionId]
  /// alone, so combined payments reuse that UI unchanged. Submission itself
  /// still branches on which specific field is set — see
  /// [_submitSessionPayment]. Mirrors `frontend-flutter-pos`'s own
  /// `_isSessionMode` getter.
  bool get _isSessionMode =>
      widget.sessionId != null || widget.sessionIds != null;

  /// Only a single table's Pay Bill offers the customer button. A combined
  /// multi-table payment settles who is paying before it opens this screen
  /// (`combined_bill_customer_screen.dart`), a single-sale checkout picks its
  /// customer on the cart, and a table's Credit already chose who owes the
  /// bill before opening this screen ([PaymentScreen.customerLocked]).
  bool get _canPickCustomer =>
      widget.sessionId != null &&
      widget.sessionIds == null &&
      !widget.customerLocked;

  /// A cart resumed from a held ticket is paid directly on its own existing
  /// Sale row (PUT then pay/credit) rather than creating a second Sale and
  /// voiding the original — otherwise the paid receipt loses its TKT- ticket
  /// number and shows as a brand-new sale, and a failed release of the old
  /// ticket would leave the same order both paid and still open. The backend
  /// update leaves the table/dining-session untouched (see
  /// `SaleService#update`).
  ///
  /// Only when held tickets are backend-synced ([AppConfig
  /// .enableHeldTicketSync]): a local-only ticket's id is not a backend Sale
  /// id, and `PUT /sales/{id}` on it would hit an unrelated record.
  bool get _paysHeldTicketInPlace =>
      widget.heldTicketId != null && AppConfig.enableHeldTicketSync;

  Future<SaleResponse> _createOrUpdateSale(
    SaleService saleService,
    Map<String, dynamic> request,
  ) => _paysHeldTicketInPlace
      ? saleService.updateSale(widget.heldTicketId!, request)
      : saleService.createSale(request);

  /// Post-settlement cleanup of the resumed held ticket, if any — see
  /// [_paysHeldTicketInPlace] for the two cases.
  Future<void> _settleHeldTicket() async {
    final ticketId = widget.heldTicketId;
    if (ticketId == null) return;
    final held = ref.read(heldTicketProvider.notifier);
    if (_paysHeldTicketInPlace) {
      // The ticket's own Sale row is now settled in place, so it already
      // drops out of the Held Tickets list on the backend side — this just
      // clears local bill-print tracking and refreshes the list.
      await held.markTicketPaid(ticketId);
    } else {
      // Fire-and-forget, non-fatal (see HeldTicketNotifier
      // .releaseTicketById's own doc comment).
      unawaited(held.releaseTicketById(ticketId));
    }
  }

  // Snapshot of the cart's items/subtotal/discount/tax right before it's
  // cleared on successful payment — the completed screen's "View Receipt"
  // button needs these for `ReceiptViewModel.fromCart` after the cart
  // itself has already emptied out.
  List<CartItem> _savedSaleItems = [];
  double _savedSubtotal = 0;
  double _savedDiscountAmount = 0;
  double _savedTaxAmount = 0;

  /// How the just-completed sale was served, captured at submit time so the
  /// post-payment receipt can print its "Order Type" row even if the
  /// `GET /sales/{id}/receipt` fetch that normally carries `orderMode`
  /// hasn't succeeded yet — by then the cart has already been cleared, so
  /// reading it back from `cartProvider` would report the default.
  OrderMode? _completedOrderMode;

  // Cash tendered by the customer for a full-amount cash payment, converted
  // into the store's currency (`_currency`). `_displayTotal` already
  // reflects discounts and modifier price deltas, so change is simply
  // tendered - total.
  double? _cashReceived;

  // The currency the customer is actually handing over (e.g. paying in
  // Riel even though prices are quoted in USD) and the raw number entered
  // in that currency, before conversion.
  String _tenderCurrency = 'KHR';
  double? _cashReceivedRaw;
  final _cashReceivedCtl = TextEditingController();

  // Notes field for the "Pay Later / Credit" dialog — owned here (not
  // local to the dialog) so it's disposed at the normal widget-lifecycle
  // point, matching source.
  final _creditNotesCtl = TextEditingController();

  // Exchange rates for currencies a customer can pay cash in, each
  // "units of that currency per 1 USD". Seeded with the standard USD/KHR
  // pairing so the screen works before the backend value loads.
  Map<String, TenderCurrency> _rates = const {
    'USD': TenderCurrency(code: 'USD', symbol: r'$', ratePerUsd: 1),
    'KHR': TenderCurrency(code: 'KHR', symbol: '៛', ratePerUsd: 4100),
  };

  double _convert(double amount, String fromCode, String toCode) {
    final fromRate = _rates[fromCode]?.ratePerUsd ?? 1;
    final toRate = _rates[toCode]?.ratePerUsd ?? 1;
    return amount / fromRate * toRate;
  }

  /// Renders [amountInStoreCurrency] as both a dollar and a riel figure
  /// stacked, since change is handed back in whichever bills the drawer
  /// has regardless of what the customer paid with.
  Widget _dualCurrencyAmount(
    double amountInStoreCurrency, {
    required Color color,
    double primaryFontSize = 18,
    double secondaryFontSize = 13,
  }) {
    if (!(_rates.containsKey('USD') && _rates.containsKey('KHR'))) {
      return Text(
        formatAmount(amountInStoreCurrency, _currency),
        style: TextStyle(
          fontSize: primaryFontSize,
          fontWeight: FontWeight.w800,
          color: color,
        ),
      );
    }
    final usd = _currency == 'USD'
        ? amountInStoreCurrency
        : _convert(amountInStoreCurrency, _currency, 'USD');
    final khr = _currency == 'KHR'
        ? amountInStoreCurrency
        : _convert(amountInStoreCurrency, _currency, 'KHR');
    return Column(
      crossAxisAlignment: CrossAxisAlignment.end,
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(
          '${_currency == 'USD' ? '' : '≈ '}${formatAmount(usd, 'USD')}',
          style: TextStyle(
            fontSize: primaryFontSize,
            fontWeight: FontWeight.w800,
            color: color,
          ),
        ),
        Text(
          '${_currency == 'KHR' ? '' : '≈ '}${formatAmount(khr, 'KHR')}',
          style: TextStyle(
            fontSize: secondaryFontSize,
            fontWeight: FontWeight.w700,
            color: color,
          ),
        ),
      ],
    );
  }

  // Stable idempotency key for this checkout, generated once so a retry
  // after a timeout/network error reuses the same key — the backend
  // dedupes on `clientRef` and returns the existing sale instead of
  // creating a duplicate.
  final String _clientRef = const Uuid().v4();

  String _getOrderModeFromCart() {
    switch (ref.read(cartProvider).orderMode) {
      case OrderMode.dineIn:
        return 'DINE_IN';
      case OrderMode.takeaway:
        return 'TAKEAWAY';
      case OrderMode.delivery:
        return 'DELIVERY';
    }
  }

  List<double> _quickCashAmounts() {
    if (_tenderCurrency == 'KHR') {
      return [1000, 5000, 10000, 20000, 50000, 100000];
    }
    return [1, 5, 10, 20, 50, 100];
  }

  void _setTenderCurrency(String code) {
    if (code == _tenderCurrency) return;
    setState(() {
      _tenderCurrency = code;
      _cashReceivedRaw = null;
      _cashReceived = null;
      _cashReceivedCtl.clear();
    });
  }

  void _onCashReceivedChanged(String text) {
    final raw = double.tryParse(text);
    setState(() {
      _cashReceivedRaw = raw;
      _cashReceived = raw == null
          ? null
          : _convert(raw, _tenderCurrency, _currency);
    });
  }

  double get _totalPaid => _splits
      .where((s) => s.status == SplitStatus.authorized)
      .fold(0.0, (sum, s) => sum + s.amount);

  bool get _allPaid =>
      _splits.isNotEmpty &&
      _splits.every((s) => s.status == SplitStatus.authorized);

  double get _changeDue {
    final received = _cashReceived;
    if (received == null) return 0;
    final diff = received - _displayTotal;
    return diff > 0 ? diff : 0;
  }

  double get _amountShort {
    final received = _cashReceived;
    if (received == null) return _displayTotal;
    final diff = _displayTotal - received;
    return diff > 0 ? diff : 0;
  }

  @override
  void initState() {
    super.initState();
    _displayTotal = widget.total;
    _effectiveCustomerId = widget.customerId;
    _resetSplits();
    try {
      final cur = readCurrency(ref);
      if (cur.isNotEmpty) _currency = cur;
    } catch (_) {}
    _tenderCurrency = _currency;

    ref
        .read(tenderCurrenciesProvider.future)
        .then((rates) {
          if (mounted && rates.isNotEmpty) setState(() => _rates = rates);
        })
        .catchError((_) {});

    ref
        .read(customerDisplayProvider.notifier)
        .broadcastPaymentPending(
          _displayTotal,
          currencySymbol: currencySymbol(_currency),
        );
    if (_isSessionMode) _refreshSessionBill();
  }

  /// Session/combined mode has no local cart to price from, so the bill's
  /// discount and tax — and, with [rewardId], what redeeming it really saves —
  /// come from the backend. A reward comes off the price before tax, so it
  /// lowers the tax as well: taking the reward's raw value off the
  /// tax-inclusive total would ask the customer for more than the backend
  /// records.
  ///
  /// Silent when there is no preview (an offline/older backend): the screen
  /// keeps what it already shows and the payment itself is still validated by
  /// the backend.
  Future<void> _refreshSessionBill({int? rewardId}) async {
    final ids = widget.sessionIds ?? <int>[widget.sessionId!];
    BillPreview? preview;
    try {
      preview = await ref
          .read(diningSessionServiceProvider)
          .previewBill(ids, redeemedRewardId: rewardId);
    } catch (_) {
      return;
    }
    if (!mounted || preview == null) return;
    // The reward was changed or cleared while this was in flight.
    if (_sessionRedeemedRewardId != rewardId) return;

    final BillPreview p = preview;
    final changed = (p.balanceDue - _displayTotal).abs() > 0.004;
    setState(() {
      _displayTotal = p.balanceDue;
      _sessionTaxAmount = p.taxAmount;
      _sessionDiscountAmount = (p.discountAmount - p.rewardAmount).clamp(
        0.0,
        double.infinity,
      );
      if (rewardId != null) _sessionRewardDiscountAmount = p.rewardAmount;
    });
    if (changed) _resetSplits();
  }

  /// Mirrors the current split rows to the paired customer display. A
  /// no-op fire-and-forget call — see `customerDisplayProvider`'s doc
  /// comment — so it never blocks or breaks the split-payment flow.
  void _broadcastSplitUpdate() {
    ref
        .read(customerDisplayProvider.notifier)
        .broadcastPaymentSplitUpdate(
          splits: _splits
              .where((s) => s.status == SplitStatus.authorized)
              .map(
                (s) => <String, dynamic>{
                  'method': s.method.code,
                  'amount': s.amount,
                },
              )
              .toList(),
          remaining: _displayTotal - _totalPaid,
          currencySymbol: currencySymbol(_currency),
        );
  }

  @override
  void dispose() {
    _cashReceivedCtl.dispose();
    _creditNotesCtl.dispose();
    super.dispose();
  }

  // ── Split arithmetic ──

  void _resetSplits() {
    _splitCount = 1;
    _splits = [SplitRow(id: 0)];
    _rebalance();
    _paymentState = PaymentState.idle;
    _processingIndex = -1;
    setState(() {});
  }

  /// Distribute [_displayTotal] across all rows equally. Last row absorbs
  /// the cent remainder.
  void _rebalance() {
    if (_splits.isEmpty) return;
    final total = _displayTotal;
    final count = _splits.length;
    final floorCents = (total * 100 / count).floor();
    final remainder = (total * 100).round() - floorCents * count;
    for (int i = 0; i < count; i++) {
      final cents = (i < count - 1) ? floorCents : floorCents + remainder;
      _splits[i].amount = cents / 100.0;
    }
    _broadcastSplitUpdate();
  }

  void _increaseSplits() {
    if (_splitCount >= 6) return;
    _splitCount++;
    _splits.add(SplitRow(id: _splits.length));
    _rebalance();
    setState(() {});
  }

  void _decreaseSplits() {
    if (_splitCount <= 1) return;
    _splitCount--;
    _splits.removeLast();
    _rebalance();
    setState(() {});
  }

  void _updateSplitMethod(int index, PaymentMethod method) {
    setState(() => _splits[index].method = method);
  }

  void _updateSplitAmount(int index, double amount) {
    setState(() {
      _splits[index].amount = amount.clamp(0, _displayTotal);
    });
  }

  // ── State machine transitions ──

  void _enterSplitMode() {
    _paymentState = PaymentState.splitting;
    _processingIndex = -1;
    _rebalance();
    setState(() {});
  }

  Future<void> _chargeSplit(int index) async {
    if (_processingIndex >= 0) return;
    setState(() {
      _processingIndex = index;
      _splits[index].status = SplitStatus.authorizing;
    });
    await Future.delayed(const Duration(milliseconds: 500));
    if (!mounted) return;
    setState(() {
      _splits[index].status = SplitStatus.authorized;
      _processingIndex = -1;
    });
    _broadcastSplitUpdate();
  }

  void _payFullAmount() {
    _cashReceived = null;
    _cashReceivedRaw = null;
    _splits = [SplitRow(id: 0)];
    _splits[0].amount = _displayTotal;
    _splits[0].status = SplitStatus.authorized;
    _submitSaleToBackend();
  }

  /// Entry point for the "Pay Later / Credit" button. A credit sale always
  /// needs a customer to owe the balance to (enforced authoritatively by
  /// the backend's `credit()` endpoint too — this is just an earlier,
  /// friendlier prompt) — the customer picker on the cart screen is where
  /// `widget.customerId` actually gets set before this screen opens.
  Future<void> _startCreditSale() async {
    if (_effectiveCustomerId == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(context.l10n.paymentScreenCreditRequiresCustomer),
        ),
      );
      return;
    }
    final result = await _showCreditSaleDialog();
    if (result == null || !mounted) return;
    await _submitCreditSale(
      dueDate: result.dueDate,
      expiresAt: result.expiresAt,
      notes: result.notes,
    );
  }

  Future<_CreditSaleDialogResult?> _showCreditSaleDialog() {
    DateTime dueDate = DateTime.now().add(const Duration(days: 30));
    DateTime? expiresAt;
    _creditNotesCtl.clear();

    return showDialog<_CreditSaleDialogResult>(
      context: context,
      builder: (dialogCtx) {
        return StatefulBuilder(
          builder: (dialogCtx, setDialogState) {
            Future<void> pickDueDate() async {
              final picked = await showDatePicker(
                context: dialogCtx,
                initialDate: dueDate,
                firstDate: DateTime.now(),
                lastDate: DateTime.now().add(const Duration(days: 3650)),
              );
              if (picked != null) {
                setDialogState(() {
                  dueDate = picked;
                  // An already-set expiration earlier than the new due date
                  // would silently violate the due<=expires rule — clear it
                  // rather than submit something the backend will reject.
                  if (expiresAt != null && expiresAt!.isBefore(dueDate)) {
                    expiresAt = null;
                  }
                });
              }
            }

            Future<void> pickExpiresAt() async {
              final picked = await showDatePicker(
                context: dialogCtx,
                initialDate: expiresAt ?? dueDate,
                firstDate: dueDate,
                lastDate: DateTime.now().add(const Duration(days: 3650)),
              );
              if (picked != null) setDialogState(() => expiresAt = picked);
            }

            // AlertDialog on a phone sizes itself to content by default and
            // the dialog's own `SingleChildScrollView` keeps it from
            // overflowing if the on-screen keyboard opens for the notes
            // field — no fixed desktop-style width needed here.
            return AlertDialog(
              title: Text(dialogCtx.l10n.paymentScreenCreditDialogTitle),
              content: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      dialogCtx.l10n.paymentScreenCreditDueDateLabel,
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: PosTheme.textSecondaryOf(dialogCtx),
                      ),
                    ),
                    const SizedBox(height: 6),
                    OutlinedButton.icon(
                      onPressed: pickDueDate,
                      icon: const Icon(Icons.event, size: 18),
                      label: Text(formatReceiptDate(dueDate)),
                    ),
                    const SizedBox(height: 16),
                    Text(
                      dialogCtx.l10n.paymentScreenCreditExpiresLabel,
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: PosTheme.textSecondaryOf(dialogCtx),
                      ),
                    ),
                    const SizedBox(height: 6),
                    OutlinedButton.icon(
                      onPressed: pickExpiresAt,
                      icon: const Icon(Icons.event_busy, size: 18),
                      label: Text(
                        expiresAt != null
                            ? formatReceiptDate(expiresAt!)
                            : dialogCtx.l10n.commonNone,
                      ),
                    ),
                    const SizedBox(height: 16),
                    TextField(
                      controller: _creditNotesCtl,
                      maxLines: 2,
                      decoration: InputDecoration(
                        labelText: dialogCtx.l10n.paymentScreenCreditNotesLabel,
                        border: const OutlineInputBorder(),
                      ),
                    ),
                  ],
                ),
              ),
              actions: [
                TextButton(
                  onPressed: () => Navigator.of(dialogCtx).pop(),
                  child: Text(dialogCtx.l10n.commonCancel),
                ),
                ElevatedButton(
                  onPressed: () => Navigator.of(dialogCtx).pop(
                    _CreditSaleDialogResult(
                      dueDate: dueDate,
                      expiresAt: expiresAt,
                      notes: _creditNotesCtl.text.trim(),
                    ),
                  ),
                  child: Text(dialogCtx.l10n.paymentScreenCreditConfirm),
                ),
              ],
            );
          },
        );
      },
    );
  }

  /// Creates the sale (unpaid, same request shape [_submitSaleToBackend]
  /// uses minus the payments) and immediately converts it to a credit/
  /// "pay later" sale via [SaleService.creditSale] instead of charging it.
  /// Kept as its own method rather than folded into [_submitSaleToBackend]
  /// — the two diverge on what gets called after `createSale` (`paySale`
  /// vs `creditSale`) and on what the completed screen shows afterward
  /// (see `_buildCompleted`'s `status == 'CREDIT'` branch).
  Future<void> _submitCreditSale({
    required DateTime dueDate,
    DateTime? expiresAt,
    String? notes,
  }) async {
    if (_isSubmitting) return;
    // A table-session credit conversion never creates a new Sale / credits
    // a single Sale / releases a held ticket — see [_submitSessionCredit]
    // and [PaymentScreen.sessionId]'s doc comment. [_startCreditSale]'s
    // customerId-required check already applies unchanged here.
    if (widget.sessionIds != null) {
      return _submitCombinedCredit(
        dueDate: dueDate,
        expiresAt: expiresAt,
        notes: notes,
      );
    }
    if (_isSessionMode) {
      return _submitSessionCredit(
        dueDate: dueDate,
        expiresAt: expiresAt,
        notes: notes,
      );
    }
    setState(() => _isSubmitting = true);

    try {
      final CartState cartSnapshot = ref.read(cartProvider);
      final saleService = ref.read(saleServiceProvider);

      _savedSaleItems = List<CartItem>.from(cartSnapshot.items);
      _savedSubtotal = cartSnapshot.total;
      _savedDiscountAmount = cartSnapshot.discountAmount;
      _savedTaxAmount = cartSnapshot.taxAmount;
      _completedOrderMode = cartSnapshot.orderMode;

      final request = <String, dynamic>{
        'lines': widget.saleLines ?? [],
        'clientRef': _clientRef,
        'customerId': widget.customerId,
        if (widget.tableId != null) 'tableId': widget.tableId,
        'orderMode': _getOrderModeFromCart(),
        // Tax is per-product now — nothing to send (see
        // `_submitSaleToBackend`'s matching comment).
        if (cartSnapshot.discountAmount > 0)
          'invoiceDiscount': cartSnapshot.discountAmount,
        if (cartSnapshot.discountAmount > 0 &&
            cartSnapshot.discountReason != null)
          'discountReason': cartSnapshot.discountReason,
        // The backend recomputes this reward's actual discount value itself
        // (LoyaltyService#applyReward) rather than trusting a client-sent
        // amount — only the id needs to travel here.
        if (cartSnapshot.redeemedRewardId != null)
          'redeemedRewardId': cartSnapshot.redeemedRewardId,
      };

      // Same create-or-update-in-place choice as `_submitSaleToBackend`.
      final saleResponse = await _createOrUpdateSale(saleService, request);
      final saleId = saleResponse.id;

      final creditResponse = await saleService.creditSale(
        saleId,
        dueDate: dueDate,
        expiresAt: expiresAt,
        notes: (notes != null && notes.isNotEmpty) ? notes : null,
      );

      if (!mounted) return;

      await _settleHeldTicket();

      await ref.read(cartProvider.notifier).clear();

      if (mounted) {
        setState(() {
          _completedSale = creditResponse;
          _paymentState = PaymentState.completed;
          _isSubmitting = false;
        });
      }

      ref.read(customerDisplayProvider.notifier).broadcastIdle();

      if (mounted) unawaited(_autoPrintIfEnabled(context, saleId));
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(context.l10n.paymentScreenCreditSaleFailed('$e')),
            backgroundColor: PosTheme.errorRed,
          ),
        );
        setState(() {
          _paymentState = PaymentState.failed;
          _isSubmitting = false;
        });
      }
    }
  }

  /// Converts a whole table session's open bill to customer debt in one
  /// shot — `POST /api/pos/dining-sessions/{id}/credit` — instead of the
  /// normal create-Sale -> credit -> release-held-ticket dance
  /// [_submitCreditSale] runs for a single Sale. Mirrors
  /// [_submitSessionPayment]'s shape exactly; see that method's doc comment
  /// for why no held-ticket release happens here.
  Future<void> _submitSessionCredit({
    required DateTime dueDate,
    DateTime? expiresAt,
    String? notes,
  }) async {
    setState(() => _isSubmitting = true);
    try {
      final sessionId = widget.sessionId!;
      final receipt = await ref
          .read(diningSessionsProvider.notifier)
          .creditOpenBill(
            sessionId,
            customerId: _effectiveCustomerId!,
            dueDate: _isoDate(dueDate),
            expiresAt: expiresAt != null ? _isoDate(expiresAt) : null,
            notes: (notes != null && notes.isNotEmpty) ? notes : null,
          );

      if (!mounted) return;

      setState(() {
        _completedSale = SaleResponse(
          id: sessionId,
          invoiceNumber: receipt.billNumber,
          status: 'CREDIT',
          grandTotal: receipt.grandTotal,
          paidAmount: 0,
          customerId: receipt.customerId,
          customerName: receipt.customerName,
          currency: receipt.currency,
          createdAt: receipt.creditedAt,
          creditDueAt: receipt.dueAt,
          // A session credit conversion always starts fresh (nothing paid
          // yet, only just issued) — the backend's credit-receipt response
          // has no computed `creditStatus` of its own (unlike a single
          // Sale's receipt/detail), so this is the one status a brand-new
          // credit bill can honestly be.
          creditStatus: 'OPEN',
        );
        _completedSessionItems = receipt.items;
        _completedTickets = receipt.tickets;
        _completedTableSections = null;
        _completedSessionSubtotal = receipt.subtotal;
        _completedSessionTaxAmount = receipt.taxAmount;
        _completedSessionCustomerName = receipt.customerName;
        _paymentState = PaymentState.completed;
        _isSubmitting = false;
      });

      ref.read(customerDisplayProvider.notifier).broadcastIdle();

      if (mounted) unawaited(_autoPrintSessionIfEnabled(context));
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(context.l10n.paymentScreenCreditSaleFailed('$e')),
            backgroundColor: PosTheme.errorRed,
          ),
        );
        setState(() {
          _paymentState = PaymentState.failed;
          _isSubmitting = false;
        });
      }
    }
  }

  /// Combined-table counterpart of [_submitSessionCredit] — converts every
  /// selected table's open bill to ONE customer's combined debt via
  /// `POST /api/pos/dining-sessions/credit-combined`
  /// ([DiningSessionsNotifier.creditCombined]). [PaymentScreen.customerId]
  /// is always set before this screen is even reachable in credit mode — see
  /// `held_tickets_screen.dart`'s `_startCombinedCredit`, which prompts for
  /// a customer unconditionally (credit always needs one, regardless of
  /// `loyaltyCombinedRedeemEnabled` — that setting only governs whether
  /// repaying this debt later earns points).
  Future<void> _submitCombinedCredit({
    required DateTime dueDate,
    DateTime? expiresAt,
    String? notes,
  }) async {
    setState(() => _isSubmitting = true);
    try {
      final sessionIds = widget.sessionIds!;
      final receipt = await ref
          .read(diningSessionsProvider.notifier)
          .creditCombined(
            sessionIds,
            customerId: _effectiveCustomerId!,
            dueDate: _isoDate(dueDate),
            expiresAt: expiresAt != null ? _isoDate(expiresAt) : null,
            notes: (notes != null && notes.isNotEmpty) ? notes : null,
          );

      if (!mounted) return;

      setState(() {
        _completedSale = SaleResponse(
          id: sessionIds.first,
          invoiceNumber: receipt.combinedBillNumber,
          status: 'CREDIT',
          grandTotal: receipt.grandTotal,
          paidAmount: 0,
          customerId: receipt.customerId,
          customerName: receipt.customerName,
          currency: receipt.currency,
          createdAt: receipt.creditedAt,
          creditDueAt: receipt.dueAt,
          // Same reasoning as _submitSessionCredit — a combined credit
          // conversion always starts fresh, nothing paid yet.
          creditStatus: 'OPEN',
        );
        _completedSessionItems = receipt.allItems;
        _completedTickets = null;
        _completedTableSections = receipt.tables;
        _completedSessionSubtotal = receipt.subtotal;
        _completedSessionTaxAmount = receipt.taxAmount;
        _completedSessionCustomerName = receipt.customerName;
        _paymentState = PaymentState.completed;
        _isSubmitting = false;
      });

      ref.read(customerDisplayProvider.notifier).broadcastIdle();

      if (mounted) unawaited(_autoPrintSessionIfEnabled(context));
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(context.l10n.paymentScreenCreditSaleFailed('$e')),
            backgroundColor: PosTheme.errorRed,
          ),
        );
        setState(() {
          _paymentState = PaymentState.failed;
          _isSubmitting = false;
        });
      }
    }
  }

  /// Same `YYYY-MM-DD` formatting `SaleService.creditSale` uses internally
  /// — a local calendar date, not a UTC-shifted instant. Needed at this
  /// screen level too since [DiningSessionService.creditOpenBill] takes the
  /// date as a pre-formatted `String`, unlike `SaleService.creditSale`
  /// (which takes a `DateTime` and formats internally).
  String _isoDate(DateTime d) =>
      '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

  void _selectCashReceived(double rawAmount) {
    setState(() {
      _cashReceivedRaw = rawAmount;
      _cashReceivedCtl.text = _tenderCurrency == 'KHR'
          ? rawAmount.toStringAsFixed(0)
          : rawAmount.toStringAsFixed(2);
      _cashReceived = _convert(rawAmount, _tenderCurrency, _currency);
    });
  }

  /// Confirm the cash payment: charge the amount owed (never more, even if
  /// more was tendered) and keep `_cashReceived` around so the completed
  /// screen can show the actual change due back to the customer.
  void _chargeCash() {
    final received = _cashReceived ?? _displayTotal;
    final amount = received > _displayTotal ? _displayTotal : received;
    _splits = [SplitRow(id: 0)];
    _splits[0].amount = amount;
    _splits[0].method = PaymentMethod.cash;
    _splits[0].status = SplitStatus.authorized;
    _submitSaleToBackend();
  }

  /// Submit the sale and all payments to the backend API. Adapted from
  /// source's 6-step `_submitSaleToBackend`: steps 1-3 (create, pay,
  /// release the resumed held ticket) and the final cart clear are ported
  /// as-is; step 4 (waiting-tickets queue board save) and step 6's in-screen
  /// receipt fetch are out of this port's scope (see this class's doc
  /// comment), while step 6's auto-print is ported (`_autoPrintIfEnabled`).
  /// One deliberate adaptation to step 5's `clear()` call:
  /// source passes `releaseWaitingNumber: false` because its queue board
  /// (dropped here) is what releases the number later, when the customer
  /// presses "Collected". Without that screen, `false` here would leak the
  /// waiting number forever (never released) — so this port releases it
  /// immediately on successful payment instead (the default `clear()`
  /// behavior), which is the correct equivalent for a device with no
  /// separate "order collected" step.
  Future<void> _submitSaleToBackend() async {
    if (_isSubmitting) return;
    // A table-session settlement never creates a new Sale / pays a single
    // Sale / releases a held ticket — see [_submitSessionPayment] and
    // [PaymentScreen.sessionId]'s doc comment.
    if (_isSessionMode) {
      return _submitSessionPayment();
    }
    setState(() => _isSubmitting = true);

    try {
      final CartState cartSnapshot = ref.read(cartProvider);
      final saleService = ref.read(saleServiceProvider);

      // Snapshot before the cart clears below — the completed screen's
      // "View Receipt" button needs these once the cart is empty again.
      _savedSaleItems = List<CartItem>.from(cartSnapshot.items);
      _savedSubtotal = cartSnapshot.total;
      _savedDiscountAmount = cartSnapshot.discountAmount;
      _savedTaxAmount = cartSnapshot.taxAmount;
      _completedOrderMode = cartSnapshot.orderMode;

      final payments = _splits
          .where((s) => s.status == SplitStatus.authorized)
          .map((s) => paymentRequestEntry(s, _cashReceived))
          .toList();

      final request = <String, dynamic>{
        'lines': widget.saleLines ?? [],
        'clientRef': _clientRef,
        if (widget.customerId != null) 'customerId': widget.customerId,
        if (widget.tableId != null) 'tableId': widget.tableId,
        'orderMode': _getOrderModeFromCart(),
        if (payments.isNotEmpty) 'payments': payments,
        // Tax is per-product now — the backend derives it entirely from
        // each line's own product (see the backend's TaxCalculator), so
        // there's no cart-wide rate to send. The invoice discount still
        // needs to be told explicitly, same as before.
        if (cartSnapshot.discountAmount > 0)
          'invoiceDiscount': cartSnapshot.discountAmount,
        if (cartSnapshot.discountAmount > 0 &&
            cartSnapshot.discountReason != null)
          'discountReason': cartSnapshot.discountReason,
        if (cartSnapshot.redeemedRewardId != null)
          'redeemedRewardId': cartSnapshot.redeemedRewardId,
      };

      // 1. CREATE (DRAFT, no money moved, no stock deducted yet) — or, for a
      // resumed held ticket, UPDATE its own existing Sale (see
      // [_paysHeldTicketInPlace]).
      final saleResponse = await _createOrUpdateSale(saleService, request);
      final saleId = saleResponse.id;

      // The backend has now priced the sale. If its total differs from the
      // amount this screen has been asking the customer for — a catalog cached
      // before a tax setting changed elsewhere, say — take the backend's number
      // and stop: never collect an amount that differs from the sale that was
      // recorded. Charging again re-uses the same clientRef, so it lands on
      // this same sale.
      if ((saleResponse.grandTotal - _displayTotal).abs() > 0.005) {
        if (mounted) {
          setState(() {
            _displayTotal = saleResponse.grandTotal;
            _isSubmitting = false;
          });
          _resetSplits();
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(
                context.l10n.paymentScreenTotalChanged(
                  formatAmount(saleResponse.grandTotal, _currency),
                ),
              ),
              backgroundColor: PosTheme.warningAmber,
            ),
          );
        }
        return;
      }

      SaleResponse? payResponse;
      // 2. PAY — only if authorized splits exist; else the sale is
      // created but never actually paid.
      if (payments.isNotEmpty) {
        payResponse = await saleService.paySale(saleId, payments);
      } else {
        payResponse = saleResponse;
      }

      if (!mounted) return;

      // 3. settle the resumed held ticket — marked paid in place, or (for a
      // local-only ticket) released; see [_settleHeldTicket].
      await _settleHeldTicket();

      // 4. clear cart — releases the waiting number immediately (see this
      // method's doc comment for why that differs from source).
      await ref.read(cartProvider.notifier).clear();

      if (mounted) {
        setState(() {
          _completedSale = payResponse;
          _paymentState = PaymentState.completed;
          _isSubmitting = false;
        });
      }

      ref
          .read(customerDisplayProvider.notifier)
          .broadcastPaymentCompleted(
            receiptNumber: payResponse.invoiceNumber ?? 'Sale #$saleId',
            total: payResponse.grandTotal,
            amountPaid: payResponse.paidAmount,
            change: _changeDue,
            currencySymbol: currencySymbol(_currency),
          );

      if (mounted) unawaited(_autoPrintIfEnabled(context, saleId));
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(context.l10n.paymentScreenSaleFailed('$e')),
            backgroundColor: PosTheme.errorRed,
            action: SnackBarAction(
              label: context.l10n.commonRetry,
              textColor: Colors.white,
              onPressed: _submitSaleToBackend,
            ),
          ),
        );
        setState(() {
          _paymentState = PaymentState.failed;
          _isSubmitting = false;
        });
      }
    }
  }

  /// Session-mode counterpart of [_submitSaleToBackend] — settles the
  /// WHOLE table session's combined open bill via
  /// `POST /api/pos/dining-sessions/{id}/pay`
  /// ([DiningSessionsNotifier.payOpenBill]) in one call, never the
  /// create-Sale -> pay -> release-held-ticket dance [_submitSaleToBackend]
  /// runs for a single Sale. No held ticket to release (the underlying
  /// Sales are updated/closed in place by the backend), no local waiting
  /// number to save (a table session isn't tied to this app's local
  /// walk-in queue), and no separate receipt fetch needed afterward — the
  /// session-level response already carries the combined items/totals (see
  /// [_completedSessionItems]).
  Future<void> _submitSessionPayment() async {
    setState(() => _isSubmitting = true);
    try {
      final payments = _splits
          .where((s) => s.status == SplitStatus.authorized)
          .map((s) => paymentRequestEntry(s, _cashReceived))
          .toList();

      final sessionIds = widget.sessionIds;
      if (sessionIds != null) {
        await _submitCombinedPayment(sessionIds, payments);
        return;
      }

      final sessionId = widget.sessionId!;
      final receipt = await ref
          .read(diningSessionsProvider.notifier)
          .payOpenBill(
            sessionId,
            payments,
            redeemedRewardId: _sessionRedeemedRewardId,
            customerId: _effectiveCustomerId,
          );

      if (!mounted) return;

      if (_effectiveCustomerId != null) {
        ref.invalidate(customerByIdProvider(_effectiveCustomerId!));
      }

      setState(() {
        _completedSale = SaleResponse(
          id: sessionId,
          invoiceNumber: receipt.billNumber,
          status: 'PAID',
          grandTotal: receipt.grandTotal,
          paidAmount: receipt.amountPaid,
          currency: receipt.currency,
          createdAt: receipt.paidAt,
          pointsEarned: receipt.pointsEarned,
          customerLoyaltyPoints: receipt.customerLoyaltyPoints,
        );
        _completedSessionItems = receipt.items;
        _completedTickets = receipt.tickets;
        _completedTableSections = null;
        _completedSessionSubtotal = receipt.subtotal;
        _completedSessionTaxAmount = receipt.taxAmount;
        _completedSessionDiscountAmount = receipt.discountAmount;
        _completedSessionRedeemedRewardName = receipt.redeemedRewardName;
        _completedSessionPointsRedeemed = receipt.pointsRedeemed;
        _completedSessionPointsEarned = receipt.pointsEarned;
        _completedSessionCustomerLoyaltyPoints = receipt.customerLoyaltyPoints;
        _completedSessionCustomerName = receipt.customerName;
        _paymentState = PaymentState.completed;
        _isSubmitting = false;
      });

      ref
          .read(customerDisplayProvider.notifier)
          .broadcastPaymentCompleted(
            receiptNumber: receipt.billNumber ?? 'Session #$sessionId',
            total: receipt.grandTotal,
            amountPaid: receipt.amountPaid,
            change: receipt.changeAmount,
            currencySymbol: currencySymbol(_currency),
          );

      if (mounted) unawaited(_autoPrintSessionIfEnabled(context));
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(context.l10n.paymentScreenSaleFailed('$e')),
            backgroundColor: PosTheme.errorRed,
            action: SnackBarAction(
              label: context.l10n.commonRetry,
              textColor: Colors.white,
              onPressed: _submitSessionPayment,
            ),
          ),
        );
        setState(() {
          _paymentState = PaymentState.failed;
          _isSubmitting = false;
        });
      }
    }
  }

  /// The combined-table counterpart of the single-session block in
  /// [_submitSessionPayment] — `POST /api/pos/dining-sessions/pay-combined`
  /// via [DiningSessionsNotifier.payCombined]. Exceptions are left to
  /// propagate to [_submitSessionPayment]'s own catch block (this is only
  /// ever called from inside that method's try), so failure handling —
  /// snackbar, retry, resetting [_isSubmitting] — stays in exactly one place
  /// for both the single- and combined-session paths.
  ///
  /// [CombinedBillReceipt.allItems] still feeds [_completedSessionItems]
  /// (used for Khmer-text detection and as the flat fallback) — but
  /// [_completedTableSections] carries [CombinedBillReceipt.tables] itself,
  /// so the printed receipt shows each table's own tickets under its own
  /// heading (see `ReceiptViewModel.tableGroups`) instead of one anonymous
  /// flat list.
  Future<void> _submitCombinedPayment(
    List<int> sessionIds,
    List<Map<String, dynamic>> payments,
  ) async {
    final receipt = await ref
        .read(diningSessionsProvider.notifier)
        .payCombined(
          sessionIds,
          payments,
          customerId: _effectiveCustomerId,
          redeemedRewardId: _sessionRedeemedRewardId,
        );

    if (!mounted) return;

    if (_effectiveCustomerId != null) {
      ref.invalidate(customerByIdProvider(_effectiveCustomerId!));
    }

    setState(() {
      _completedSale = SaleResponse(
        id: sessionIds.first,
        invoiceNumber: receipt.combinedBillNumber,
        status: 'PAID',
        grandTotal: receipt.grandTotal,
        paidAmount: receipt.amountPaid,
        currency: receipt.currency,
        createdAt: receipt.paidAt,
        pointsEarned: receipt.pointsEarned,
        customerLoyaltyPoints: receipt.customerLoyaltyPoints,
      );
      _completedSessionItems = receipt.allItems;
      _completedTickets = null;
      _completedTableSections = receipt.tables;
      _completedSessionSubtotal = receipt.subtotal;
      _completedSessionTaxAmount = receipt.taxAmount;
      _completedSessionDiscountAmount = receipt.discountAmount;
      _completedSessionRedeemedRewardName = receipt.redeemedRewardName;
      _completedSessionPointsRedeemed = receipt.pointsRedeemed;
      _completedSessionPointsEarned = receipt.pointsEarned;
      _completedSessionCustomerLoyaltyPoints = receipt.customerLoyaltyPoints;
      _completedSessionCustomerName = receipt.customerName;
      _paymentState = PaymentState.completed;
      _isSubmitting = false;
    });

    ref
        .read(customerDisplayProvider.notifier)
        .broadcastPaymentCompleted(
          receiptNumber:
              receipt.combinedBillNumber ?? 'Combined #${sessionIds.join('+')}',
          total: receipt.grandTotal,
          amountPaid: receipt.amountPaid,
          change: receipt.changeAmount,
          currencySymbol: currencySymbol(_currency),
        );

    if (mounted) unawaited(_autoPrintSessionIfEnabled(context));
  }

  /// Reads Settings → POS → "Auto-print after payment"
  /// (`BusinessSettings.autoPrintReceipt`, off by default) fresh from the
  /// server each time — null if it couldn't be read.
  Future<bool?> _readAutoPrintSetting() async {
    try {
      final pos = await ref.read(settingsServiceProvider).getPosSettings();
      return pos['autoPrintReceipt'] as bool? ?? false;
    } catch (e) {
      debugPrint('Auto-print setting check failed (non-fatal): $e');
      return null;
    }
  }

  /// Runs one auto-print attempt (see [runAutoPrint]) while the completed
  /// screen shows "Printing…" and can't be left — the print needs this
  /// screen mounted (Khmer receipts are rasterized from its context), so
  /// leaving early would skip the print silently. A failed print (printer
  /// missing/offline, render error, hung past the timeout) is reported via
  /// the app-level messenger, captured up front so the message still shows
  /// even if the screen is gone by then. Nothing is shown when the setting
  /// is off.
  Future<void> _runAutoPrint(
    BuildContext context,
    Future<bool> Function() attemptPrint,
  ) async {
    if (!mounted) return;
    final messenger = ScaffoldMessenger.of(context);
    final failedText = context.l10n.paymentScreenAutoPrintFailed;
    setState(() => _autoPrintPhase = _AutoPrintPhase.checking);

    var outcome = AutoPrintOutcome.failed;
    try {
      outcome = await runAutoPrint(
        isEnabled: _readAutoPrintSetting,
        attemptPrint: () async {
          if (!mounted) return false;
          return attemptPrint();
        },
        onPrintStarted: () {
          if (mounted) {
            setState(() => _autoPrintPhase = _AutoPrintPhase.printing);
          }
        },
      );
    } finally {
      if (mounted) setState(() => _autoPrintPhase = _AutoPrintPhase.idle);
    }

    if (outcome == AutoPrintOutcome.failed) {
      messenger.showSnackBar(
        SnackBar(
          content: Text(failedText),
          backgroundColor: PosTheme.errorRed,
          duration: const Duration(seconds: 6),
        ),
      );
    }
  }

  /// Prints [saleId]'s receipt automatically, but only when the auto-print
  /// setting is on — see [_runAutoPrint].
  Future<void> _autoPrintIfEnabled(BuildContext context, int saleId) =>
      _runAutoPrint(
        context,
        () => ref.read(printServiceProvider).printReceipt(context, saleId),
      );

  /// Session-settlement counterpart to [_autoPrintIfEnabled] — a session
  /// settlement has no single Sale id to fetch a receipt for, so this builds
  /// the same view model the on-screen session receipt preview builds
  /// (see `ReceiptPreviewScreen`'s session branch) straight from the
  /// settlement response.
  Future<void> _autoPrintSessionIfEnabled(BuildContext context) =>
      _runAutoPrint(context, () => _printSessionReceipt(context));

  Future<bool> _printSessionReceipt(BuildContext context) async {
    final items = _completedSessionItems;
    final sale = _completedSale;
    // Nothing settled to print — not a printer failure, so don't report one.
    if (items == null || sale == null) return true;
    final now = DateTime.now();
    final viewModel = ReceiptViewModel.fromSessionBill(
      language: ref.read(appLanguageProvider),
      l10n: AppLocalizations.of(context),
      items: items,
      tickets: _completedTickets,
      tableSections: _completedTableSections,
      total: sale.grandTotal,
      subtotal: _completedSessionSubtotal,
      taxAmount: _completedSessionTaxAmount,
      paidAmount: sale.paidAmount,
      changeAmount: _changeDue,
      invoiceNumber: sale.invoiceNumber,
      cashierName: sale.cashierName ?? '',
      currency: sale.currency ?? _currency,
      saleDate: formatReceiptDate(now),
      saleTime: formatReceiptTime(now),
      // Same live rates the on-screen session receipt uses (see the
      // ReceiptPreviewScreen push in _buildCompleted) — a session settlement
      // has no single Sale to have frozen a rate onto.
      exchangeRateKhr: _rates['KHR']?.ratePerUsd,
      localKhrUsdRate: ref.read(khrUsdExchangeRateProvider),
      // A session settlement always has a table, so it is dine-in unless a
      // different mode was captured at submit time.
      orderMode: _completedOrderMode ?? OrderMode.dineIn,
      discountAmount: _completedSessionDiscountAmount,
      redeemedRewardName: _completedSessionRedeemedRewardName,
      pointsRedeemed: _completedSessionPointsRedeemed,
      pointsEarned: _completedSessionPointsEarned,
      customerLoyaltyPoints: _completedSessionCustomerLoyaltyPoints,
      customerName: _completedSessionCustomerName,
    );
    final jobSuffix =
        widget.sessionId?.toString() ?? widget.sessionIds?.join('_') ?? '';
    return ref
        .read(printServiceProvider)
        .printReceiptViewModel(
          context,
          viewModel,
          jobName: 'session_$jobSuffix',
        );
  }

  void _newSale() {
    // Mirrors desktop's `_done()`/`_newSale()` idle broadcasts — this port
    // has no separate credit-sale flow or "Done" button (see class doc
    // comment), so "New Sale" is the sole point where the paired display
    // should drop back to its idle screen.
    ref.read(customerDisplayProvider.notifier).broadcastIdle();
    Navigator.of(context).popUntil((r) => r.isFirst);
  }

  Future<void> _showAmountEditor(int index) async {
    final split = _splits[index];
    final ctl = TextEditingController(text: split.amount.toStringAsFixed(2));
    final result = await showDialog<double>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(
          ctx.l10n.paymentScreenSplitAmountTitle((index + 1).toString()),
        ),
        content: TextField(
          controller: ctl,
          keyboardType: const TextInputType.numberWithOptions(decimal: true),
          inputFormatters: [
            FilteringTextInputFormatter.allow(RegExp(r'^\d*\.?\d{0,2}')),
          ],
          decoration: InputDecoration(
            prefixText: '${currencySymbol(_currency)} ',
            border: const OutlineInputBorder(),
          ),
          autofocus: true,
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: Text(ctx.l10n.commonCancel),
          ),
          ElevatedButton(
            onPressed: () {
              final amt = double.tryParse(ctl.text) ?? 0;
              Navigator.pop(ctx, amt);
            },
            child: Text(ctx.l10n.commonApply),
          ),
        ],
      ),
    );
    if (result != null && mounted) {
      _updateSplitAmount(index, result.clamp(0, _displayTotal));
    }
    ctl.dispose();
  }

  // ═══════════════════════════════════════════════════════════════
  // BUILD
  // ═══════════════════════════════════════════════════════════════
  @override
  Widget build(BuildContext context) {
    // Blocks the system back gesture while the auto-print attempt is running
    // (see _runAutoPrint) — the AppBar arrow and New Sale button are
    // disabled separately.
    return PopScope(
      canPop: !_autoPrintBusy,
      child: Scaffold(
        backgroundColor: PosTheme.backgroundPageOf(context),
        appBar: _buildAppBar(),
        body: _buildBody(),
      ),
    );
  }

  PreferredSizeWidget _buildAppBar() {
    String title;
    switch (_paymentState) {
      case PaymentState.idle:
        title = context.l10n.posCheckout;
        break;
      case PaymentState.splitting:
        title = context.l10n.paymentScreenSplitPayment;
        break;
      case PaymentState.completed:
        title = context.l10n.paymentScreenPaymentComplete;
        break;
      case PaymentState.failed:
        title = context.l10n.paymentScreenPaymentFailed;
        break;
    }
    return AppBar(
      title: Text(title),
      leading: IconButton(
        icon: const Icon(Icons.arrow_back),
        onPressed: _autoPrintBusy
            ? null
            : () {
                if (_paymentState == PaymentState.completed) {
                  Navigator.of(context).popUntil((r) => r.isFirst);
                } else {
                  Navigator.of(context).pop();
                }
              },
      ),
      actions: [
        if (_paymentState == PaymentState.splitting && _splits.length > 1)
          TextButton(
            onPressed: _resetSplits,
            style: TextButton.styleFrom(foregroundColor: Colors.white),
            child: Text(context.l10n.commonReset),
          ),
      ],
    );
  }

  Widget _buildBody() {
    switch (_paymentState) {
      case PaymentState.idle:
        return _buildIdle();
      case PaymentState.splitting:
        return _buildSplitting();
      case PaymentState.completed:
        return _buildCompleted();
      case PaymentState.failed:
        return _buildFailed();
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // IDLE — total, cash-received calculator, action buttons
  // ═══════════════════════════════════════════════════════════════
  /// The customer button on a single table's Pay Bill (see
  /// [_canPickCustomer]): shows whoever this bill is for — the first ticket's
  /// customer unless another was picked — or "Select customer" when no ticket
  /// has one, and opens the customer picker. Picking is optional; leaving it
  /// alone changes nothing. Mirrors `frontend-flutter-pos`'s payment screen.
  Widget _buildSessionCustomerButton() {
    final customerId = _effectiveCustomerId;
    final String label;
    if (customerId == null) {
      label = context.l10n.cartSelectCustomer;
    } else {
      final fallback = context.l10n.cartPanelCustomerFallback('$customerId');
      label = ref
          .watch(customerByIdProvider(customerId))
          .when(
            data: (customer) => customer?.resolvedDisplayName ?? fallback,
            loading: () => fallback,
            error: (_, _) => fallback,
          );
    }
    return Padding(
      padding: const EdgeInsets.only(top: 10),
      child: SizedBox(
        width: double.infinity,
        child: OutlinedButton.icon(
          key: const ValueKey('payment-session-customer-button'),
          icon: const Icon(Icons.person_outline, size: 20),
          label: Text(label, maxLines: 1, overflow: TextOverflow.ellipsis),
          onPressed: _isSubmitting ? null : _pickSessionCustomer,
          style: OutlinedButton.styleFrom(
            foregroundColor: PosTheme.textPrimaryOf(context),
            side: BorderSide(color: PosTheme.borderColorOf(context)),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
            ),
          ),
        ),
      ),
    );
  }

  /// Opens the customer picker for [_buildSessionCustomerButton] and makes
  /// the pick the customer of this bill. Cancelling changes nothing, and the
  /// picker (`forCreditSelection`) has no "Walk-in" option — a customer
  /// already on a ticket can be replaced, not removed.
  Future<void> _pickSessionCustomer() async {
    final picked = await Navigator.of(context).push<int>(
      MaterialPageRoute<int>(
        builder: (_) => const CustomerPickerScreen(forCreditSelection: true),
      ),
    );
    if (!mounted || picked == null || picked == _effectiveCustomerId) return;
    setState(() {
      _effectiveCustomerId = picked;
      // A reward redeemed for the previous customer was paid for with THEIR
      // points and can't move to someone else — take it back off the bill
      // (same as the "clear reward" button) before switching.
      if (_sessionRedeemedRewardId != null) {
        _displayTotal += _sessionRewardDiscountAmount;
        _sessionRedeemedRewardId = null;
        _sessionRedeemedRewardName = null;
        _sessionRewardDiscountAmount = 0;
      }
    });
    ref.invalidate(customerByIdProvider(picked));
    _refreshSessionBill();
  }

  /// Points balance + redeem/remove-reward row, shown only once a customer
  /// is attached (checkout can't redeem points for a walk-in). ADAPTED from
  /// frontend-flutter-pos's `_buildLoyaltySection` — this app has no cart
  /// totals breakdown on the payment screen to fold it into, so it's a
  /// standalone row under the "Total Due" caption instead.
  ///
  /// A dining-session bill ([_isSessionMode]) never goes through
  /// [cartProvider] at all — [_submitSessionPayment] sends `payments`
  /// straight to `payOpenBill`, nothing cart-related — so redemption here
  /// tracks its own local state ([_sessionRedeemedRewardId]) instead of the
  /// cart's, and is threaded into that request explicitly. The single-sale
  /// branch below is unchanged from before session support was added.
  Widget _buildLoyaltySection() {
    final customerId = _effectiveCustomerId;
    // No customer yet, so nothing to earn or redeem for. A single table's Pay
    // Bill has the customer button above ([_buildSessionCustomerButton]) to
    // pick one; a combined bill settles its customer up front, and a
    // single-sale checkout picks it on the cart.
    if (customerId == null) return const SizedBox.shrink();

    final customerAsync = ref.watch(customerByIdProvider(customerId));
    final points = customerAsync.valueOrNull?.loyaltyPoints;
    final cart = _isSessionMode ? null : ref.watch(cartProvider);
    final hasReward = _isSessionMode
        ? _sessionRedeemedRewardId != null
        : cart!.redeemedRewardId != null;

    void clear() {
      if (_isSessionMode) {
        setState(() {
          _displayTotal += _sessionRewardDiscountAmount;
          _sessionRedeemedRewardId = null;
          _sessionRedeemedRewardName = null;
          _sessionRewardDiscountAmount = 0;
        });
        // Replaces the estimate above with the backend's exact figure (tax
        // rises back when the reward comes off).
        _refreshSessionBill();
      } else {
        ref.read(cartProvider.notifier).clearReward();
        // The cart prices its own total, reward and tax included.
        setState(() => _displayTotal = ref.read(cartProvider).finalTotal);
        _resetSplits();
      }
    }

    Future<void> redeem() async {
      final result = await showRewardPickerScreen(
        context,
        customerId: customerId,
        subtotal: _isSessionMode
            ? (widget.sessionSubtotal ?? _displayTotal)
            : cart!.total,
      );
      if (result == null) return;
      if (_isSessionMode) {
        setState(() {
          _sessionRedeemedRewardId = result.reward.id;
          _sessionRedeemedRewardName = result.reward.nameEn;
          _sessionRewardDiscountAmount = result.discountAmount;
          _displayTotal -= result.discountAmount;
        });
        // The reward comes off before tax, so the real saving is a little more
        // than its face value: the backend's exact figure replaces the
        // estimate above.
        _refreshSessionBill(rewardId: result.reward.id);
      } else {
        ref
            .read(cartProvider.notifier)
            .applyReward(result.reward, result.discountAmount);
        // The cart prices its own total with the reward taken off before tax.
        setState(() => _displayTotal = ref.read(cartProvider).finalTotal);
        _resetSplits();
      }
    }

    return Padding(
      padding: const EdgeInsets.only(top: 10),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          if (points != null) ...[
            Text(
              context.l10n.loyaltyPointsBalance('$points'),
              style: TextStyle(
                fontSize: 12,
                color: PosTheme.textSecondaryOf(context),
              ),
            ),
            const SizedBox(width: 12),
          ],
          // Single-sale mode already shows which reward is applied via the
          // cart totals row (`loyaltyRewardDiscountLabel`) elsewhere on
          // this screen — this session-only name avoids that same
          // information being invisible here, since a session bill has no
          // such totals breakdown to show it in.
          if (_isSessionMode &&
              hasReward &&
              _sessionRedeemedRewardName != null) ...[
            Flexible(
              child: Text(
                _sessionRedeemedRewardName!,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 12,
                  color: PosTheme.textSecondaryOf(context),
                ),
              ),
            ),
            const SizedBox(width: 8),
          ],
          if (hasReward)
            TextButton(
              onPressed: clear,
              child: Text(context.l10n.loyaltyClearRewardButton),
            )
          else
            TextButton(
              onPressed: redeem,
              child: Text(context.l10n.loyaltyRedeemRewardButton),
            ),
        ],
      ),
    );
  }

  /// Subtotal / Discount / Reward / Tax under the big total due, so what is
  /// being charged adds up on screen: `subtotal - discount - reward + tax =
  /// total`. Each row appears only when it applies — an untaxed, undiscounted
  /// bill shows just the total, and there is never a "Tax 0" row.
  Widget _buildTotalsBreakdown() {
    final double subtotal;
    final double discount;
    final double reward;
    final double tax;
    if (_isSessionMode) {
      subtotal = widget.sessionSubtotal ?? 0;
      discount = _sessionDiscountAmount;
      reward = _sessionRewardDiscountAmount;
      tax = _sessionTaxAmount;
    } else {
      final cart = ref.watch(cartProvider);
      subtotal = cart.total;
      discount = cart.discountAmount;
      reward = cart.loyalty;
      tax = cart.taxAmount;
    }
    if (subtotal <= 0 || (discount <= 0 && reward <= 0 && tax <= 0)) {
      return const SizedBox.shrink();
    }
    Widget row(String label, String value) => Padding(
      padding: const EdgeInsets.symmetric(vertical: 2),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            label,
            style: TextStyle(
              fontSize: 13,
              color: PosTheme.textSecondaryOf(context),
            ),
          ),
          Text(
            value,
            style: TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w600,
              color: PosTheme.textPrimaryOf(context),
            ),
          ),
        ],
      ),
    );
    return Padding(
      padding: const EdgeInsets.only(top: PosTheme.spacingMd),
      child: Column(
        children: [
          row(context.l10n.cartSubtotal, formatAmount(subtotal, _currency)),
          if (discount > 0)
            row(
              context.l10n.cartDiscount,
              '-${formatAmount(discount, _currency)}',
            ),
          if (reward > 0)
            row(
              context.l10n.loyaltyRewardDiscountLabel,
              '-${formatAmount(reward, _currency)}',
            ),
          if (tax > 0) row(context.l10n.cartTax, formatAmount(tax, _currency)),
        ],
      ),
    );
  }

  Widget _buildIdle() {
    // A combined multi-table payment can be switched fully loyalty-blind
    // (Settings → POS → Loyalty → "Allow loyalty on combined-table
    // payments"): the backend then ignores any customer/reward sent with it,
    // so offering to attach one or redeem a reward here would be a dead end.
    // Only combined mode reads this setting — every other flow is unchanged.
    final combinedLoyaltyOff =
        widget.sessionIds != null &&
        ref
                .watch(posSettingsProvider)
                .valueOrNull?['loyaltyCombinedRedeemEnabled'] ==
            false;
    return SingleChildScrollView(
      padding: const EdgeInsets.all(PosTheme.spacingLg),
      child: Column(
        children: [
          Text(
            formatAmount(_displayTotal, _currency),
            style: TextStyle(
              fontSize: 44,
              fontWeight: FontWeight.w800,
              color: PosTheme.textPrimaryOf(context),
            ),
          ),
          const SizedBox(height: 4),
          Text(
            context.l10n.paymentScreenTotalDue,
            style: TextStyle(
              fontSize: 14,
              color: PosTheme.textSecondaryOf(context),
            ),
          ),
          _buildTotalsBreakdown(),
          if (_canPickCustomer) _buildSessionCustomerButton(),
          if (!combinedLoyaltyOff &&
              (_effectiveCustomerId != null || _isSessionMode))
            _buildLoyaltySection(),
          const SizedBox(height: PosTheme.spacingXl),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Flexible(
                child: Text(
                  context.l10n.paymentScreenCashReceived,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                    color: PosTheme.textSecondaryOf(context),
                  ),
                ),
              ),
              Row(
                mainAxisSize: MainAxisSize.min,
                children:
                    (_rates.keys.toList()
                          ..sort((a, b) => a == _currency ? -1 : 1))
                        .map((code) {
                          final selected = code == _tenderCurrency;
                          return Padding(
                            padding: const EdgeInsets.only(left: 6),
                            child: GestureDetector(
                              onTap: () => _setTenderCurrency(code),
                              child: Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 10,
                                  vertical: 4,
                                ),
                                decoration: BoxDecoration(
                                  color: selected
                                      ? PosTheme.primaryGreen
                                      : PosTheme.backgroundCardOf(context),
                                  borderRadius: BorderRadius.circular(
                                    PosTheme.radiusPill,
                                  ),
                                  border: Border.all(
                                    color: selected
                                        ? PosTheme.primaryGreen
                                        : PosTheme.borderColorOf(context),
                                  ),
                                ),
                                child: Text(
                                  '${_rates[code]?.symbol ?? code} $code',
                                  style: TextStyle(
                                    fontSize: 11,
                                    fontWeight: FontWeight.w700,
                                    color: selected
                                        ? Colors.white
                                        : PosTheme.textSecondaryOf(context),
                                  ),
                                ),
                              ),
                            ),
                          );
                        })
                        .toList(),
              ),
            ],
          ),
          const SizedBox(height: PosTheme.spacingSm),
          TextField(
            controller: _cashReceivedCtl,
            keyboardType: const TextInputType.numberWithOptions(decimal: true),
            inputFormatters: [
              FilteringTextInputFormatter.allow(
                _tenderCurrency == 'KHR'
                    ? RegExp(r'^\d*')
                    : RegExp(r'^\d*\.?\d{0,2}'),
              ),
            ],
            style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
            decoration: InputDecoration(
              isDense: true,
              prefixText:
                  _rates[_tenderCurrency]?.symbol ??
                  currencySymbol(_tenderCurrency),
              hintText: _tenderCurrency == 'KHR' ? '0' : '0.00',
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
              ),
            ),
            onChanged: _onCashReceivedChanged,
          ),
          const SizedBox(height: PosTheme.spacingSm),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            alignment: WrapAlignment.center,
            children: _quickCashAmounts().map((amount) {
              final totalInTender = _convert(
                _displayTotal,
                _currency,
                _tenderCurrency,
              );
              final tolerance = _tenderCurrency == 'KHR' ? 50 : 0.01;
              final isExact = (amount - totalInTender).abs() < tolerance;
              return SizedBox(
                width: 82,
                height: 44,
                child: ElevatedButton(
                  onPressed: () => _selectCashReceived(amount.toDouble()),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: isExact
                        ? PosTheme.primaryGreen
                        : PosTheme.backgroundCardOf(context),
                    foregroundColor: isExact
                        ? Colors.white
                        : PosTheme.textPrimaryOf(context),
                    side: BorderSide(
                      color: isExact
                          ? PosTheme.primaryGreen
                          : PosTheme.borderColorOf(context),
                    ),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(PosTheme.radiusSmall),
                    ),
                    padding: EdgeInsets.zero,
                    elevation: 0,
                  ),
                  child: Text(
                    isExact
                        ? context.l10n.paymentScreenExact
                        : formatAmount(amount, _tenderCurrency),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              );
            }).toList(),
          ),
          if (_cashReceived != null) ...[
            const SizedBox(height: PosTheme.spacingMd),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              decoration: BoxDecoration(
                color:
                    (_amountShort > 0
                            ? PosTheme.warningAmber
                            : PosTheme.primaryGreen)
                        .withValues(alpha: 0.1),
                borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Padding(
                    padding: const EdgeInsets.only(top: 2),
                    child: Text(
                      _amountShort > 0
                          ? context.l10n.paymentScreenShort
                          : context.l10n.receiptChange,
                      style: TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                        color: _amountShort > 0
                            ? PosTheme.warningAmber
                            : PosTheme.primaryGreen,
                      ),
                    ),
                  ),
                  _dualCurrencyAmount(
                    _amountShort > 0 ? _amountShort : _changeDue,
                    color: _amountShort > 0
                        ? PosTheme.warningAmber
                        : PosTheme.primaryGreen,
                  ),
                ],
              ),
            ),
          ],
          const SizedBox(height: PosTheme.spacingXl),
          SizedBox(
            width: double.infinity,
            height: 56,
            child: ElevatedButton.icon(
              icon: const Icon(Icons.money, size: 22),
              label: Text(
                context.l10n.paymentScreenChargeCash,
                style: const TextStyle(
                  fontSize: 17,
                  fontWeight: FontWeight.w700,
                ),
              ),
              onPressed: _isSubmitting ? null : _chargeCash,
              style: ElevatedButton.styleFrom(
                backgroundColor: PosTheme.primaryGreen,
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
                ),
              ),
            ),
          ),
          const SizedBox(height: PosTheme.spacingMd),
          SizedBox(
            width: double.infinity,
            height: 56,
            child: ElevatedButton.icon(
              icon: const Icon(Icons.call_split, size: 22),
              label: Text(
                context.l10n.paymentScreenSplitPayment,
                style: const TextStyle(
                  fontSize: 17,
                  fontWeight: FontWeight.w700,
                ),
              ),
              onPressed: _isSubmitting ? null : _enterSplitMode,
              style: ElevatedButton.styleFrom(
                backgroundColor: PosTheme.accentBlue,
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
                ),
              ),
            ),
          ),
          const SizedBox(height: PosTheme.spacingMd),
          SizedBox(
            width: double.infinity,
            height: 56,
            child: ElevatedButton.icon(
              icon: const Icon(Icons.payment, size: 22),
              label: Text(
                context.l10n.paymentScreenPayFullAmount,
                style: const TextStyle(
                  fontSize: 17,
                  fontWeight: FontWeight.w700,
                ),
              ),
              onPressed: _isSubmitting ? null : _payFullAmount,
              style: ElevatedButton.styleFrom(
                backgroundColor: PosTheme.accentBlue,
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
                ),
              ),
            ),
          ),
          const SizedBox(height: PosTheme.spacingMd),
          SizedBox(
            width: double.infinity,
            height: 56,
            child: OutlinedButton.icon(
              icon: const Icon(Icons.schedule, size: 22),
              label: Text(
                context.l10n.paymentScreenPayLater,
                style: const TextStyle(
                  fontSize: 17,
                  fontWeight: FontWeight.w700,
                ),
              ),
              onPressed: _isSubmitting ? null : _startCreditSale,
              style: OutlinedButton.styleFrom(
                foregroundColor: PosTheme.textPrimaryOf(context),
                side: BorderSide(color: PosTheme.borderColorOf(context)),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  // ═══════════════════════════════════════════════════════════════
  // SPLITTING
  // ═══════════════════════════════════════════════════════════════
  Widget _buildSplitting() {
    final remaining = _displayTotal - _totalPaid;
    return Column(
      children: [
        Container(
          padding: const EdgeInsets.symmetric(
            horizontal: PosTheme.spacingLg,
            vertical: PosTheme.spacingMd,
          ),
          color: PosTheme.backgroundCardOf(context),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      context.l10n.paymentScreenTotalLabel(
                        formatAmount(_displayTotal, _currency),
                      ),
                      style: const TextStyle(
                        fontWeight: FontWeight.w700,
                        fontSize: 18,
                      ),
                    ),
                    Text(
                      remaining > 0
                          ? context.l10n.paymentScreenRemainingLabel(
                              formatAmount(remaining, _currency),
                            )
                          : context.l10n.paymentScreenAllPaid,
                      style: TextStyle(
                        fontSize: 13,
                        fontWeight: remaining > 0
                            ? FontWeight.w500
                            : FontWeight.w700,
                        color: remaining > 0
                            ? PosTheme.warningAmber
                            : PosTheme.primaryGreen,
                      ),
                    ),
                  ],
                ),
              ),
              Container(
                decoration: BoxDecoration(
                  border: Border.all(color: PosTheme.borderColorOf(context)),
                  borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    IconButton(
                      icon: const Icon(Icons.remove, size: 18),
                      onPressed: _splits.length > 1 ? _decreaseSplits : null,
                    ),
                    SizedBox(
                      width: 36,
                      child: Text(
                        '${_splits.length}',
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          fontWeight: FontWeight.w700,
                          fontSize: 15,
                        ),
                      ),
                    ),
                    IconButton(
                      icon: const Icon(Icons.add, size: 18),
                      onPressed: _splits.length < 6 ? _increaseSplits : null,
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const Divider(height: 1),
        Expanded(
          child: ListView.builder(
            padding: const EdgeInsets.all(12),
            itemCount: _splits.length,
            itemBuilder: (ctx, i) => _splitRow(i),
          ),
        ),
        Container(
          padding: const EdgeInsets.symmetric(
            horizontal: PosTheme.spacingLg,
            vertical: PosTheme.spacingMd,
          ),
          color: PosTheme.backgroundCardOf(context),
          child: SafeArea(
            child: SizedBox(
              width: double.infinity,
              height: 50,
              child: _allPaid
                  ? ElevatedButton.icon(
                      icon: const Icon(Icons.check_circle, size: 22),
                      label: Text(
                        context.l10n.commonDone,
                        style: const TextStyle(
                          fontSize: 17,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      onPressed: _isSubmitting ? null : _submitSaleToBackend,
                      style: ElevatedButton.styleFrom(
                        backgroundColor: PosTheme.primaryGreen,
                        foregroundColor: Colors.white,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(
                            PosTheme.radiusMedium,
                          ),
                        ),
                      ),
                    )
                  : Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Text(
                                context.l10n.paymentScreenRemaining,
                                style: TextStyle(
                                  fontSize: 11,
                                  color: PosTheme.textSecondaryOf(context),
                                ),
                              ),
                              Text(
                                formatAmount(remaining, _currency),
                                style: const TextStyle(
                                  fontSize: 18,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                            ],
                          ),
                        ),
                        Flexible(
                          child: Text(
                            context.l10n.paymentScreenOfAmount(
                              formatAmount(_displayTotal, _currency),
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 13,
                              color: PosTheme.textSecondaryOf(context),
                            ),
                          ),
                        ),
                      ],
                    ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _splitRow(int index) {
    final sp = _splits[index];
    final processing = index == _processingIndex;
    final paid = sp.status == SplitStatus.authorized;
    final canCharge = !paid && _processingIndex < 0;
    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(8),
        side: BorderSide(
          color: paid
              ? PosTheme.primaryGreen
              : (processing
                    ? sp.method.color
                    : PosTheme.borderColorOf(context)),
          width: paid || processing ? 1.5 : 1,
        ),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        child: Row(
          children: [
            Container(
              width: 32,
              height: 32,
              decoration: BoxDecoration(
                color: paid
                    ? PosTheme.primaryGreen
                    : sp.method.color.withValues(alpha: 0.1),
                shape: BoxShape.circle,
              ),
              alignment: Alignment.center,
              child: paid
                  ? const Icon(Icons.check, size: 18, color: Colors.white)
                  : Text(
                      '${index + 1}',
                      style: TextStyle(
                        fontWeight: FontWeight.w700,
                        fontSize: 14,
                        color: sp.method.color,
                      ),
                    ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  paid
                      ? Row(
                          children: [
                            Icon(
                              sp.method.icon,
                              size: 14,
                              color: PosTheme.primaryGreen,
                            ),
                            const SizedBox(width: 4),
                            Flexible(
                              child: Text(
                                sp.method.label(context.l10n),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  fontSize: 11,
                                  fontWeight: FontWeight.w600,
                                  color: PosTheme.primaryGreen,
                                ),
                              ),
                            ),
                            const Spacer(),
                            Icon(
                              Icons.check_circle,
                              size: 13,
                              color: PosTheme.primaryGreen,
                            ),
                            const SizedBox(width: 3),
                            Text(
                              context.l10n.receiptPaid,
                              style: TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w600,
                                color: PosTheme.primaryGreen,
                              ),
                            ),
                          ],
                        )
                      : SizedBox(
                          height: 30,
                          child: DropdownButtonHideUnderline(
                            child: DropdownButton<PaymentMethod>(
                              value: sp.method,
                              isExpanded: true,
                              items: PaymentMethod.values
                                  .map(
                                    (m) => DropdownMenuItem(
                                      value: m,
                                      child: Row(
                                        children: [
                                          Icon(
                                            m.icon,
                                            size: 14,
                                            color: m.color,
                                          ),
                                          const SizedBox(width: 5),
                                          Text(
                                            m.label(context.l10n),
                                            style: const TextStyle(
                                              fontSize: 11,
                                              fontWeight: FontWeight.w600,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  )
                                  .toList(),
                              onChanged: (v) {
                                if (v != null) _updateSplitMethod(index, v);
                              },
                            ),
                          ),
                        ),
                  const SizedBox(height: 3),
                  GestureDetector(
                    onTap: paid ? null : () => _showAmountEditor(index),
                    child: Text(
                      formatAmount(sp.amount, _currency),
                      style: TextStyle(
                        fontSize: 17,
                        fontWeight: FontWeight.w800,
                        color: paid
                            ? PosTheme.primaryGreen
                            : PosTheme.textPrimaryOf(context),
                      ),
                    ),
                  ),
                ],
              ),
            ),
            if (!paid)
              SizedBox(
                height: 34,
                child: ElevatedButton(
                  onPressed: canCharge ? () => _chargeSplit(index) : null,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: canCharge
                        ? sp.method.color
                        : sp.method.color.withValues(alpha: 0.3),
                    foregroundColor: Colors.white,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(6),
                    ),
                    padding: const EdgeInsets.symmetric(horizontal: 14),
                    elevation: 0,
                  ),
                  child: processing
                      ? const SizedBox(
                          width: 15,
                          height: 15,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: Colors.white,
                          ),
                        )
                      : Text(
                          context.l10n.paymentScreenCharge,
                          style: const TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                ),
              ),
          ],
        ),
      ),
    );
  }

  // ═══════════════════════════════════════════════════════════════
  // COMPLETED — simplified from source: no email (Day 12/13 scope, not
  // built yet). A summary, a manual Print Receipt preview, and a way back
  // to the register; auto-print runs from the submit paths (`_runAutoPrint`).
  // ═══════════════════════════════════════════════════════════════
  Widget _buildCompleted() {
    final sale = _completedSale;
    return SingleChildScrollView(
      padding: const EdgeInsets.all(PosTheme.spacingLg),
      child: Column(
        children: [
          const SizedBox(height: 24),
          Icon(Icons.check_circle, size: 72, color: PosTheme.primaryGreen),
          const SizedBox(height: 16),
          Text(
            sale?.status == 'CREDIT'
                ? context.l10n.paymentScreenCreditSaleCreated
                : context.l10n.paymentScreenPaymentComplete,
            style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w700),
          ),
          if (sale?.invoiceNumber != null) ...[
            const SizedBox(height: 4),
            Text(
              context.l10n.paymentScreenInvoiceNumber('${sale!.invoiceNumber}'),
              style: TextStyle(
                fontSize: 16,
                color: PosTheme.textSecondaryOf(context),
                fontWeight: FontWeight.w500,
              ),
            ),
          ],
          // A table-session settlement (single or combined) has no local
          // waiting-number ticket — this badge only makes sense for the
          // walk-in cart flow.
          if (!_isSessionMode) ...[
            const SizedBox(height: 10),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 8),
              decoration: BoxDecoration(
                color: PosTheme.primaryGreen.withValues(alpha: 0.1),
                borderRadius: BorderRadius.circular(20),
                border: Border.all(
                  color: PosTheme.primaryGreen.withValues(alpha: 0.3),
                ),
              ),
              child: Text(
                context.l10n.paymentScreenWaitingNumber(
                  widget.waitingNumber.toString().padLeft(3, '0'),
                ),
                style: TextStyle(
                  color: PosTheme.primaryGreen,
                  fontSize: 18,
                  fontWeight: FontWeight.w800,
                ),
              ),
            ),
          ],
          const SizedBox(height: 24),
          Card(
            elevation: 0,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(PosTheme.radiusLarge),
              side: BorderSide(color: PosTheme.borderColorOf(context)),
            ),
            child: Padding(
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _receiptRow(
                    context.l10n.cartTotal,
                    formatAmount(_displayTotal, _currency),
                    bold: true,
                    large: true,
                  ),
                  const SizedBox(height: 12),
                  Divider(color: PosTheme.dividerColorOf(context)),
                  const SizedBox(height: 8),
                  // A credit sale has no payments yet — a breakdown would
                  // just show zero. Show the status/due date the cashier
                  // and customer actually need instead, matching source.
                  if (sale?.status == 'CREDIT') ...[
                    _receiptRow(
                      context.l10n.paymentScreenCreditStatusLabel,
                      creditStatusLabel(context.l10n, sale?.creditStatus),
                      bold: true,
                      valueColor: creditStatusColor(sale?.creditStatus),
                    ),
                    if (sale?.creditDueAt != null) ...[
                      const SizedBox(height: 6),
                      _receiptRow(
                        context.l10n.paymentScreenCreditDueLabel,
                        formatReceiptDate(
                          parseBackendTimestamp(sale!.creditDueAt) ??
                              DateTime.now(),
                        ),
                      ),
                    ],
                  ] else ...[
                    Text(
                      context.l10n.paymentScreenPayments,
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: PosTheme.textSecondaryOf(context),
                      ),
                    ),
                    const SizedBox(height: 8),
                    ..._splits
                        .where((s) => s.status == SplitStatus.authorized)
                        .map(
                          (s) => Padding(
                            padding: const EdgeInsets.only(bottom: 6),
                            child: _receiptRow(
                              s.method.label(context.l10n),
                              formatAmount(s.amount, _currency),
                              valueColor: s.method.color,
                            ),
                          ),
                        ),
                    const SizedBox(height: 8),
                    Divider(color: PosTheme.dividerColorOf(context)),
                    const SizedBox(height: 8),
                    _receiptRow(
                      context.l10n.receiptPaid,
                      formatAmount(_totalPaid, _currency),
                      bold: true,
                    ),
                    if (_cashReceived != null) ...[
                      const SizedBox(height: 6),
                      _receiptRow(
                        context.l10n.paymentScreenCashReceived,
                        formatAmount(
                          _cashReceivedRaw ?? _cashReceived!,
                          _tenderCurrency,
                        ),
                      ),
                    ],
                    if (_cashReceived != null && _changeDue > 0) ...[
                      const SizedBox(height: 6),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            context.l10n.receiptChange,
                            style: TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w500,
                              color: PosTheme.textSecondaryOf(context),
                            ),
                          ),
                          _dualCurrencyAmount(
                            _changeDue,
                            color: PosTheme.primaryGreen,
                            primaryFontSize: 15,
                            secondaryFontSize: 12,
                          ),
                        ],
                      ),
                    ],
                    if (_completedSale?.customerLoyaltyPoints != null) ...[
                      const SizedBox(height: 8),
                      Divider(color: PosTheme.dividerColorOf(context)),
                      const SizedBox(height: 8),
                      if (_completedSale!.redeemedRewardName != null &&
                          _completedSale!.pointsRedeemed > 0)
                        _receiptRow(
                          context.l10n.loyaltyRewardRedeemedReceipt,
                          '${_completedSale!.redeemedRewardName} '
                          '(-${_completedSale!.pointsRedeemed})',
                        ),
                      if (_completedSale!.pointsEarned > 0) ...[
                        const SizedBox(height: 6),
                        _receiptRow(
                          context.l10n.loyaltyPointsEarnedReceipt,
                          '+${_completedSale!.pointsEarned}',
                          valueColor: PosTheme.primaryGreen,
                        ),
                      ],
                      const SizedBox(height: 6),
                      _receiptRow(
                        context.l10n.loyaltyUpdatedBalanceReceipt,
                        '${_completedSale!.customerLoyaltyPoints}',
                        bold: true,
                      ),
                    ],
                  ],
                ],
              ),
            ),
          ),
          const SizedBox(height: 24),
          SizedBox(
            height: 48,
            width: double.infinity,
            child: OutlinedButton.icon(
              icon: const Icon(Icons.receipt_long_outlined, size: 20),
              label: Text(context.l10n.receiptsScreenPrintReceipt),
              onPressed: () => Navigator.of(context).push(
                MaterialPageRoute<void>(
                  // A session settlement has no `GET /sales/{id}/receipt`
                  // to fetch — the combined items/subtotal/tax are already
                  // fully known from the settlement response (see
                  // _submitSessionPayment/_submitSessionCredit), so build
                  // straight from those instead of the walk-in-sale fields
                  // below (which are all empty in session mode).
                  builder: (_) => _isSessionMode
                      ? ReceiptPreviewScreen(
                          total: _completedSale?.grandTotal ?? _displayTotal,
                          subtotal: _completedSessionSubtotal,
                          taxAmount: _completedSessionTaxAmount,
                          sessionItems: _completedSessionItems ?? const [],
                          sessionTickets: _completedTickets,
                          sessionTableSections: _completedTableSections,
                          exchangeRateKhr: _rates['KHR']?.ratePerUsd,
                          // A session settlement always has a table, so it
                          // is dine-in unless a different mode was captured
                          // at submit time.
                          orderMode: _completedOrderMode ?? OrderMode.dineIn,
                          splits: _splits
                              .where((s) => s.status == SplitStatus.authorized)
                              .map(
                                (s) => SplitRowReceipt(
                                  methodLabel: s.method.label(context.l10n),
                                  amount: s.amount,
                                ),
                              )
                              .toList(),
                          invoiceNumber: _completedSale?.invoiceNumber,
                          cashierName: _completedSale?.cashierName ?? '',
                          currency: _completedSale?.currency ?? _currency,
                          paidAmountOverride: _completedSale?.paidAmount,
                          changeAmountOverride: _changeDue,
                          discountAmount: _completedSessionDiscountAmount,
                          redeemedRewardName:
                              _completedSessionRedeemedRewardName,
                          pointsRedeemed: _completedSessionPointsRedeemed,
                          pointsEarned: _completedSessionPointsEarned,
                          customerLoyaltyPoints:
                              _completedSessionCustomerLoyaltyPoints,
                          customerName: _completedSessionCustomerName,
                        )
                      : ReceiptPreviewScreen(
                          total: _displayTotal,
                          subtotal: _savedSubtotal,
                          discountAmount: _savedDiscountAmount,
                          taxAmount: _savedTaxAmount,
                          splits: _splits
                              .where((s) => s.status == SplitStatus.authorized)
                              .map(
                                (s) => SplitRowReceipt(
                                  methodLabel: s.method.label(context.l10n),
                                  amount: s.amount,
                                ),
                              )
                              .toList(),
                          invoiceNumber: _completedSale?.invoiceNumber,
                          cashierName: _completedSale?.cashierName ?? '',
                          saleItems: _savedSaleItems,
                          currency: _currency,
                          redeemedRewardName:
                              _completedSale?.redeemedRewardName,
                          pointsRedeemed: _completedSale?.pointsRedeemed ?? 0,
                          pointsEarned: _completedSale?.pointsEarned ?? 0,
                          customerLoyaltyPoints:
                              _completedSale?.customerLoyaltyPoints,
                          // No human-readable table name available here —
                          // only `widget.tableId` (a raw backend id), and
                          // `tableSelectionProvider`'s selection has
                          // already moved on by the time payment
                          // completes. Showing the raw id would read as a
                          // typo, not a table number.
                          paidAmountOverride: _completedSale?.paidAmount,
                          changeAmountOverride: _changeDue,
                          // The order type captured when the sale was
                          // submitted — the cart is already cleared by now,
                          // so reading it back would report the default.
                          orderMode: _completedOrderMode,
                        ),
                ),
              ),
            ),
          ),
          const SizedBox(height: 12),
          SizedBox(
            height: 52,
            width: double.infinity,
            child: ElevatedButton.icon(
              icon: _autoPrintPhase == _AutoPrintPhase.printing
                  ? const SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(
                        strokeWidth: 2.5,
                        color: Colors.white,
                      ),
                    )
                  : const Icon(Icons.add_circle_outline, size: 22),
              label: Text(
                _autoPrintPhase == _AutoPrintPhase.printing
                    ? context.l10n.paymentScreenPrinting
                    : context.l10n.paymentScreenNewSale,
                style: const TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w700,
                ),
              ),
              onPressed: _autoPrintBusy ? null : _newSale,
              style: ElevatedButton.styleFrom(
                backgroundColor: PosTheme.primaryGreen,
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _receiptRow(
    String label,
    String value, {
    Color? valueColor,
    bool bold = false,
    bool large = false,
  }) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Flexible(
          child: Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: large ? 16 : 14,
              fontWeight: bold ? FontWeight.w700 : FontWeight.w500,
              color: PosTheme.textSecondaryOf(context),
            ),
          ),
        ),
        const SizedBox(width: PosTheme.spacingSm),
        Flexible(
          child: Text(
            value,
            textAlign: TextAlign.end,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: large ? 20 : 15,
              fontWeight: FontWeight.w800,
              color: valueColor ?? PosTheme.textPrimaryOf(context),
            ),
          ),
        ),
      ],
    );
  }

  // ═══════════════════════════════════════════════════════════════
  // FAILED
  // ═══════════════════════════════════════════════════════════════
  Widget _buildFailed() {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          const Icon(Icons.error_outline, size: 72, color: PosTheme.errorRed),
          const SizedBox(height: 16),
          Text(
            context.l10n.paymentScreenPaymentFailed,
            style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 32),
          ElevatedButton(
            onPressed: _resetSplits,
            child: Text(context.l10n.paymentScreenTryAgain),
          ),
        ],
      ),
    );
  }
}

/// Result of the "Pay Later / Credit" dialog — see `_showCreditSaleDialog`.
class _CreditSaleDialogResult {
  const _CreditSaleDialogResult({
    required this.dueDate,
    this.expiresAt,
    this.notes,
  });

  final DateTime dueDate;
  final DateTime? expiresAt;
  final String? notes;
}
