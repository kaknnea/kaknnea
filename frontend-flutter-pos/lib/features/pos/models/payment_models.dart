/// Payment status for a transaction.
enum PaymentStatus { pending, completed, failed }

/// Request model for processing a payment.
class PaymentProcessRequest {
  /// Total amount due for the sale.
  final double totalDue;

  /// Total amount paid by the customer.
  final double totalPaid;
  // Add other fields as needed

  PaymentProcessRequest({
    required this.totalDue,
    required this.totalPaid,
  });

  /// Creates PaymentProcessRequest from JSON.
  factory PaymentProcessRequest.fromJson(Map<String, dynamic> json) =>
      PaymentProcessRequest(
        totalDue: (json['totalDue'] as num).toDouble(),
        totalPaid: (json['totalPaid'] as num).toDouble(),
      );

  /// Converts PaymentProcessRequest to JSON.
  Map<String, dynamic> toJson() => {
        'totalDue': totalDue,
        'totalPaid': totalPaid,
      };

  /// Sample data for testing.
  static PaymentProcessRequest sample() => PaymentProcessRequest(
        totalDue: 100.0,
        totalPaid: 120.0,
      );
}

/// Response model for a processed payment.
class PaymentProcessResponse {
  /// Sale ID for the transaction.
  final int saleId;

  /// Status of the payment.
  final PaymentStatus status;

  /// Raw status string from backend.
  final String rawStatus;

  /// Total amount due.
  final double totalDue;

  /// Total amount paid.
  final double totalPaid;

  /// Change to return to customer.
  final double change;

  /// Receipt number.
  final String receiptNo;

  /// Transaction ID.
  final String transactionId;

  /// Timestamp of the transaction.
  final DateTime timestamp;

  PaymentProcessResponse({
    required this.saleId,
    required this.status,
    required this.rawStatus,
    required this.totalDue,
    required this.totalPaid,
    required this.change,
    required this.receiptNo,
    required this.transactionId,
    required this.timestamp,
  });

  /// Creates PaymentProcessResponse from JSON.
  factory PaymentProcessResponse.fromJson(Map<String, dynamic> json) =>
      PaymentProcessResponse(
        saleId: json['saleId'] as int,
        status: PaymentStatus.values.firstWhere(
          (e) => e.name == (json['status'] as String),
          orElse: () => PaymentStatus.failed,
        ),
        rawStatus: json['rawStatus'] as String,
        totalDue: (json['totalDue'] as num).toDouble(),
        totalPaid: (json['totalPaid'] as num).toDouble(),
        change: (json['change'] as num).toDouble(),
        receiptNo: json['receiptNo'] as String,
        transactionId: json['transactionId'] as String,
        timestamp: DateTime.parse(json['timestamp'] as String),
      );

  /// Converts PaymentProcessResponse to JSON.
  Map<String, dynamic> toJson() => {
        'saleId': saleId,
        'status': status.name,
        'rawStatus': rawStatus,
        'totalDue': totalDue,
        'totalPaid': totalPaid,
        'change': change,
        'receiptNo': receiptNo,
        'transactionId': transactionId,
        'timestamp': timestamp.toIso8601String(),
      };

  /// Sample data for testing.
  static PaymentProcessResponse sample() => PaymentProcessResponse(
        saleId: 1,
        status: PaymentStatus.completed,
        rawStatus: 'completed',
        totalDue: 100.0,
        totalPaid: 120.0,
        change: 20.0,
        receiptNo: 'R12345',
        transactionId: 'T98765',
        timestamp: DateTime.now(),
      );
}
