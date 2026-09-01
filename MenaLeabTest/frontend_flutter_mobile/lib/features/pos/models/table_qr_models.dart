/// Response shape shared by the backend's `POST /api/tables/{id}/qr-token`
/// (lazily creates a token if the table doesn't have one yet, otherwise
/// returns the existing one) and `POST /api/tables/{id}/qr-token/regenerate`
/// (always issues a brand-new token, permanently invalidating any
/// previously printed QR). Both endpoints return a JSON object with
/// `tableId` (number) and `qrToken` (string) fields — one model covers
/// both callers, mirroring how `TableQrService` exposes them as two
/// same-shaped methods.
class TableQrToken {
  const TableQrToken({required this.tableId, required this.qrToken});

  final int tableId;
  final String qrToken;

  factory TableQrToken.fromJson(Map<String, dynamic> json) => TableQrToken(
        tableId: json['tableId'] as int,
        qrToken: json['qrToken'] as String,
      );
}
