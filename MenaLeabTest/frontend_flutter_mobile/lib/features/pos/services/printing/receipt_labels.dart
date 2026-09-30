import '../../../../l10n/generated/app_localizations.dart';
import '../../models/cart_models.dart' show OrderMode;

/// Ported from `frontend-flutter-pos/lib/features/pos/services/printing/
/// receipt_labels.dart` — COPY/ADAPT NEARLY EXACTLY. Every field-label
/// string a printed/previewed receipt needs, resolved once from
/// [AppLocalizations] and carried on `ReceiptViewModel` from then on, so
/// every renderer reads `receipt.labels.xxx` instead of hardcoding English.
class ReceiptLabels {
  const ReceiptLabels({
    required this.invoiceNumber,
    required this.date,
    required this.time,
    required this.cashier,
    required this.customer,
    required this.table,
    required this.item,
    required this.qty,
    required this.subtotal,
    required this.discount,
    required this.delivery,
    required this.otherCharge,
    required this.tax,
    required this.total,
    required this.paid,
    required this.cashReceived,
    required this.change,
    required this.paymentMethod,
    required this.exchangeRate,
    required this.totalRiel,
    required this.poweredBy,
    required this.thankYou,
    required this.emptyCart,
    required this.telFormat,
    required this.exchangeRateValueFormat,
    required this.ticket,
    required this.billHeaderTitle,
    required this.paymentStatus,
    required this.unpaid,
    required this.billDisclaimer,
    required this.billCashierNotice,
    required this.dineIn,
    required this.takeaway,
    required this.orderType,
    required this.rewardRedeemed,
    required this.pointsEarned,
    required this.updatedBalance,
    required this.dueDate,
    required this.remaining,
    required this.creditStatus,
    required this.orderRoundFormat,
  });

  factory ReceiptLabels.fromL10n(AppLocalizations l10n) => ReceiptLabels(
    invoiceNumber: l10n.receiptInvoiceNumber,
    date: l10n.receiptDate,
    time: l10n.receiptTime,
    cashier: l10n.receiptCashier,
    customer: l10n.receiptCustomer,
    table: l10n.receiptTable,
    item: l10n.receiptItem,
    qty: l10n.receiptQty,
    subtotal: l10n.receiptSubtotal,
    discount: l10n.receiptDiscount,
    delivery: l10n.receiptDelivery,
    otherCharge: l10n.receiptOtherCharge,
    tax: l10n.receiptTax,
    total: l10n.receiptTotal,
    paid: l10n.receiptPaid,
    cashReceived: l10n.paymentScreenCashReceived,
    change: l10n.receiptChange,
    paymentMethod: l10n.receiptPaymentMethod,
    exchangeRate: l10n.receiptExchangeRate,
    totalRiel: l10n.receiptsScreenTotalRielLabel,
    poweredBy: l10n.receiptsScreenPoweredBy,
    thankYou: l10n.receiptThankYou,
    emptyCart: l10n.posEmptyCart,
    telFormat: l10n.receiptsScreenTelLabel,
    exchangeRateValueFormat: l10n.receiptsScreenExchangeRateValue,
    ticket: l10n.receiptTicketNumber,
    billHeaderTitle: l10n.receiptBillHeaderTitle,
    paymentStatus: l10n.receiptPaymentStatus,
    unpaid: l10n.receiptUnpaid,
    billDisclaimer: l10n.receiptBillDisclaimer,
    billCashierNotice: l10n.receiptBillCashierNotice,
    dineIn: l10n.receiptDineIn,
    takeaway: l10n.receiptTakeaway,
    orderType: l10n.receiptOrderType,
    rewardRedeemed: l10n.loyaltyRewardRedeemedReceipt,
    pointsEarned: l10n.loyaltyPointsEarnedReceipt,
    updatedBalance: l10n.loyaltyUpdatedBalanceReceipt,
    dueDate: l10n.paymentScreenCreditDueLabel,
    remaining: l10n.creditRepaymentRemainingLabel,
    creditStatus: l10n.paymentScreenCreditStatusLabel,
    orderRoundFormat: l10n.receiptOrderRound,
  );

  final String invoiceNumber;
  final String date;
  final String time;
  final String cashier;
  final String customer;
  final String table;
  final String item;
  final String qty;
  final String subtotal;
  final String discount;
  final String delivery;
  final String otherCharge;
  final String tax;
  final String total;
  final String paid;
  final String cashReceived;
  final String change;
  final String paymentMethod;
  final String exchangeRate;
  final String totalRiel;
  final String poweredBy;
  final String thankYou;
  final String emptyCart;

  /// e.g. "Tel: {phone}" — needs the actual phone number.
  final String Function(Object phone) telFormat;

  /// e.g. "1 USD = {rate} KHR" — needs the actual formatted rate.
  final String Function(Object rate) exchangeRateValueFormat;

  /// "Ticket" — used in place of [invoiceNumber] on a pre-payment bill (see
  /// `ReceiptViewModel.isBill`), since a held ticket isn't an invoice yet.
  final String ticket;

  /// "BILL / CHECK" — the document-type banner shown at the very top of a
  /// pre-payment bill, above the business name, so it can never be mistaken
  /// for a paid receipt at a glance.
  final String billHeaderTitle;

  /// "Payment Status" — label above [unpaid] on a pre-payment bill.
  final String paymentStatus;

  /// "UNPAID" — replaces the Paid/Cash Received/Change section entirely on
  /// a pre-payment bill.
  final String unpaid;

  /// "This is a bill for payment. It is NOT a payment receipt." — printed
  /// under [unpaid] on a pre-payment bill.
  final String billDisclaimer;

  /// "Please present this bill at the cashier." — printed under
  /// [billDisclaimer] on a pre-payment bill.
  final String billCashierNotice;

  /// "Dine In" — the order type shown on a bill's table banner and on the
  /// order-type row of every receipt (see [orderModeLabel]).
  final String dineIn;

  /// "Takeaway" — see [orderModeLabel].
  final String takeaway;

  /// "Order Type" — the label beside [orderModeLabel]'s value on the
  /// order-type row of a bill, receipt and reprint alike.
  final String orderType;

  /// The printable label for an order type, so every renderer (on-screen
  /// preview, PDF, ESC/POS, Khmer bitmap) shows the same localized word for
  /// the same order mode instead of each hardcoding its own. Delivery reuses
  /// [delivery] — it is the same word the delivery-charge line already
  /// prints, and a separate key would only risk the two drifting apart.
  String orderModeLabel(OrderMode mode) => switch (mode) {
    OrderMode.dineIn => dineIn,
    OrderMode.takeaway => takeaway,
    OrderMode.delivery => delivery,
  };

  /// Customer loyalty section — only rendered when
  /// [ReceiptViewModel.hasLoyaltyActivity] is true.
  final String rewardRedeemed;
  final String pointsEarned;
  final String updatedBalance;

  /// Credit ("pay later") sale block — only rendered when
  /// `ReceiptViewModel.creditStatus` is set. [dueDate] labels the due date,
  /// [remaining] the still-owed balance, [creditStatus] the status row.
  final String dueDate;
  final String remaining;
  final String creditStatus;

  /// e.g. "Order 2" — the sub-heading over one QR order round on a
  /// pre-payment bill (see `ReceiptViewModel.roundGroups`). Needs the round
  /// number.
  final String Function(Object roundNumber) orderRoundFormat;

  /// English fallback — used only where no [AppLocalizations] is available.
  static const ReceiptLabels fallback = ReceiptLabels(
    invoiceNumber: 'Invoice No.',
    date: 'Date',
    time: 'Time',
    cashier: 'Cashier',
    customer: 'Customer',
    table: 'Table',
    item: 'Item',
    qty: 'Qty',
    subtotal: 'Subtotal',
    discount: 'Discount',
    delivery: 'Delivery',
    otherCharge: 'Other Charge',
    tax: 'Tax',
    total: 'Total',
    paid: 'Paid',
    cashReceived: 'Cash Received',
    change: 'Change',
    paymentMethod: 'Payment Method',
    exchangeRate: 'Exchange rate',
    totalRiel: 'Total (Riel)',
    poweredBy: 'Powered by KAKNNEA',
    thankYou: 'Thank you for your purchase!',
    emptyCart: 'Cart is empty',
    telFormat: _fallbackTel,
    exchangeRateValueFormat: _fallbackRate,
    ticket: 'Ticket',
    billHeaderTitle: 'BILL / CHECK',
    paymentStatus: 'Payment Status',
    unpaid: 'UNPAID',
    billDisclaimer: 'This is a bill for payment. It is NOT a payment receipt.',
    billCashierNotice: 'Please present this bill at the cashier.',
    dineIn: 'Dine In',
    takeaway: 'Takeaway',
    orderType: 'Order Type',
    rewardRedeemed: 'Reward Redeemed',
    pointsEarned: 'Points Earned',
    updatedBalance: 'Updated Balance',
    dueDate: 'Due',
    remaining: 'Remaining Balance',
    creditStatus: 'Status',
    orderRoundFormat: _fallbackOrderRound,
  );

  static String _fallbackTel(Object phone) => 'Tel: $phone';
  static String _fallbackRate(Object rate) => '1 USD = $rate KHR';
  static String _fallbackOrderRound(Object roundNumber) => 'Order $roundNumber';
}
