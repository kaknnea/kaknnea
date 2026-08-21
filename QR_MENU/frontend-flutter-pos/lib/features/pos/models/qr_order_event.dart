/// Event type broadcast over `/ws/qr-orders` (see
/// `qr_order_events_client.dart`) whenever a customer confirms a QR
/// self-order or adds items to one that's already open.
enum QrOrderEventType {
  /// A brand-new order was placed from a table's QR code.
  newOrder,

  /// An already-open QR order had items added to it.
  orderUpdated,

  /// Unrecognized `type` — kept instead of throwing so a future server-side
  /// event type doesn't crash older POS builds; callers should just ignore
  /// events of this type.
  unknown,
}

QrOrderEventType _typeFromWire(String? raw) {
  switch (raw) {
    case 'NEW_QR_ORDER':
      return QrOrderEventType.newOrder;
    case 'QR_ORDER_UPDATED':
      return QrOrderEventType.orderUpdated;
    default:
      return QrOrderEventType.unknown;
  }
}

/// One `/ws/qr-orders` event — a customer confirmed a new order or added
/// items to an already-open one. See `qr_order_events_client.dart` for the
/// exact wire JSON shape this parses.
class QrOrderEvent {
  const QrOrderEvent({
    required this.type,
    required this.saleId,
    required this.saleNumber,
    required this.tableId,
    required this.tableNumber,
    this.section,
    required this.itemCount,
    required this.deltaItemCount,
    required this.grandTotal,
    required this.currency,
    required this.timestamp,
  });

  final QrOrderEventType type;
  final int saleId;
  final String saleNumber;
  final int tableId;
  final String tableNumber;
  final String? section;

  /// Total items currently on the order (after this event).
  final int itemCount;

  /// Items added by THIS event — used for the "+N items" wording on
  /// [QrOrderEventType.orderUpdated] banners. Always present on the wire,
  /// but defaults to 0 if missing.
  final int deltaItemCount;
  final double grandTotal;
  final String currency;
  final DateTime timestamp;

  /// A stable-enough identity for defensive dedupe of a replayed event
  /// after a dropped/reconnected socket (the server itself never sends the
  /// same logical event twice) — see `qr_order_events_client.dart`.
  String get dedupeKey => '$saleId|${timestamp.toIso8601String()}';

  factory QrOrderEvent.fromJson(Map<String, dynamic> json) {
    return QrOrderEvent(
      type: _typeFromWire(json['type'] as String?),
      saleId: (json['saleId'] as num?)?.toInt() ?? 0,
      saleNumber: json['saleNumber'] as String? ?? '',
      tableId: (json['tableId'] as num?)?.toInt() ?? 0,
      tableNumber: json['tableNumber'] as String? ?? '',
      section: json['section'] as String?,
      itemCount: (json['itemCount'] as num?)?.toInt() ?? 0,
      deltaItemCount: (json['deltaItemCount'] as num?)?.toInt() ?? 0,
      grandTotal: (json['grandTotal'] as num?)?.toDouble() ?? 0.0,
      currency: json['currency'] as String? ?? 'KHR',
      timestamp:
          DateTime.tryParse(json['timestamp'] as String? ?? '') ??
              DateTime.now().toUtc(),
    );
  }
}
