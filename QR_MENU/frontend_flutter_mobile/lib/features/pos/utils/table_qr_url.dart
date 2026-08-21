/// Builds the customer-facing ordering URL a table's QR code encodes:
/// `{menuBaseUrl}/table/{qrToken}`. Pulled out as a small pure function
/// (no `BuildContext`, no network) so the double-slash-safe join is
/// unit-testable on its own (see `test/table_qr_url_test.dart`) and so
/// `mobile_table_qr_screen.dart`/`TableQrPdf` never duplicate it.
class TableQrUrl {
  TableQrUrl._();

  /// Returns `null` when [menuBaseUrl] is null/blank — callers use that to
  /// show a "Menu URL not configured" message instead of generating a QR
  /// that would point at a broken URL (e.g. `/table/abc123`, no host).
  static String? build(String? menuBaseUrl, String qrToken) {
    final base = menuBaseUrl?.trim();
    if (base == null || base.isEmpty) return null;
    final trimmedBase =
        base.endsWith('/') ? base.substring(0, base.length - 1) : base;
    return '$trimmedBase/table/$qrToken';
  }
}
