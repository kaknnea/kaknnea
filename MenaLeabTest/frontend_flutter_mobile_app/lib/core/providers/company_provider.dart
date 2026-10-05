import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../features/pos/services/settings_service.dart';
import '../services/api_service.dart';

/// The store's company profile (business name, address, phone, receipt
/// footer) — fetched once per app session and cached, mirroring
/// `currencyCodeProvider`'s pattern (core/providers/currency_provider.dart),
/// so every consumer (POS AppBar, POS drawer, Settings screen) reads the same
/// value instead of each independently re-fetching and drifting apart.
///
/// ## Why this tries two endpoints
///
/// The obvious source, `/api/settings/company-profile`, requires
/// `PERM_SETTINGS_MANAGE` — a permission a **cashier does not have**. Reading
/// only that endpoint meant a cashier's bill/receipt fell back to the
/// hardcoded app name with no address or phone, and so never reflected a later
/// business-name change: the request 403'd, the failure was swallowed, and the
/// fallback was printed instead.
///
/// So the manage-only endpoint is tried first (it carries the most fields —
/// website, menuBaseUrl), and on ANY failure this falls back to
/// `/api/settings/business`, which needs only `isAuthenticated()` and returns
/// the same name/address/phone. An admin still gets the richer response; a
/// cashier gets a correct one.
///
/// After a successful save, `settings_modules_screen.dart`'s `_saveCompany()`
/// calls `ref.invalidate(companyProfileProvider)` — the same
/// invalidate-after-save pattern `_saveGeneral()` already uses for
/// `currencyCodeProvider` — so every watcher picks up the new value
/// immediately, with no full page/browser reload. If the save fails, invalidate
/// is never reached, so this provider (and therefore every screen watching it)
/// keeps showing the last-known-good profile.
final companyProfileProvider = FutureProvider<Map<String, dynamic>>((
  ref,
) async {
  final service = ref.read(settingsServiceProvider);
  try {
    return await service.getCompanyProfile();
  } on ApiException catch (e) {
    // ONLY a permission denial falls back. A cashier genuinely cannot read the
    // manage-only endpoint (403, or 401 for an expired token), and without the
    // fallback their receipt header printed the hardcoded app name with no
    // address or phone — and so never followed a later business-name change.
    //
    // Every other failure (500, timeout, socket) is rethrown on purpose: this
    // provider's contract is that a *failed refetch* surfaces as an error, so
    // `watchCompanyName`'s `valueOrNull` keeps the last-known-good name on
    // screen instead of blanking it. Swallowing those here would replace a
    // good name with a fallback one on a transient blip.
    if (e.statusCode != 401 && e.statusCode != 403) rethrow;
    return service.getBusinessSettings();
  }
});

/// Convenience helper for read-only display widgets (POS AppBar, POS
/// drawer header): the live business name, or [fallback] while the first
/// load is in flight, on error with no prior successful value, or if the
/// business name hasn't been set yet. Uses `valueOrNull` (not `.when()`)
/// so that invalidating the provider after a save briefly re-enters a
/// loading state without visibly flashing back to [fallback] — the last
/// successfully-fetched name stays on screen until the new one arrives.
String watchCompanyName(WidgetRef ref, {required String fallback}) {
  final company = ref.watch(companyProfileProvider).valueOrNull;
  final name = (company?['businessName'] as String?)?.trim();
  return (name == null || name.isEmpty) ? fallback : name;
}
