/// Ported from `frontend-flutter-pos/lib/core/utils/khmer_text.dart` —
/// COPY/ADAPT NEARLY EXACTLY. Single source of truth for "does this string
/// need Khmer-safe rendering" — used by `ReceiptViewModel.containsKhmer`.
/// Day 14's bitmap/ESC-POS Khmer rendering pipeline (not built yet) will
/// read from the same function once it exists, rather than checking Khmer
/// presence a second, different way.
// Excludes U+17DB (Khmer Sign Riel, ៛) from an otherwise-contiguous Khmer
// block match: a bare currency amount like "៛10,000" is digits/punctuation,
// not Khmer script needing shaped-glyph rendering or the printer's Khmer
// legibility boost — without this carve-out, every price on a Riel-currency
// receipt was misdetected as "Khmer text", inflating every item/subtotal/
// total value by kPrintKhmerSizeBoostPx for no legibility reason.
final RegExp _khmerPattern = RegExp(r'[ក-៚ៜ-៿]');

bool containsKhmerText(String text) => _khmerPattern.hasMatch(text);
