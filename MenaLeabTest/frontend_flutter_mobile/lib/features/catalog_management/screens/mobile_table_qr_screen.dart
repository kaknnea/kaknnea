import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:printing/printing.dart';

import '../../../core/config/pos_theme.dart';
import '../../../core/providers/company_provider.dart';
import '../../../core/utils/l10n_extensions.dart';
import '../../../core/widgets/form_section_skeleton.dart';
import '../../../l10n/generated/app_localizations.dart';
import '../../pos/models/table_models.dart';
import '../../pos/services/printing/table_qr_card_content.dart';
import '../../pos/services/printing/table_qr_pdf.dart';
import '../../pos/services/table_qr_service.dart';
import '../../pos/utils/table_qr_url.dart';

/// Staff-side "Generate QR" flow for a single table — pushed from
/// `mobile_table_management_screen.dart`'s per-row action, mirroring
/// `_openEdit`'s `Navigator.push(MaterialPageRoute(...))` convention
/// exactly (this app has no `go_router`/named routes). This is a normal
/// full-screen route push, not a `MobileShellScreen` tab body, so
/// `Navigator.pop()` (used by the AppBar back button and the regenerate
/// flow staying on this screen) is safe here — the "never pop the shell"
/// gotcha only applies to the bottom-nav tab screens.
///
/// On open, lazily creates (or fetches the existing) QR token via
/// `POST /api/tables/{id}/qr-token`, then reads `menuBaseUrl`/
/// `businessName` from the same `companyProfileProvider` every other
/// screen in this app already uses for company profile data. The QR
/// itself encodes `{menuBaseUrl}/table/{qrToken}` (see `TableQrUrl.build`)
/// — a plain web URL any phone camera opens directly, no in-app scanning
/// involved on the customer's side.
class MobileTableQrScreen extends ConsumerStatefulWidget {
  const MobileTableQrScreen({super.key, required this.table});

  final RestaurantTable table;

  @override
  ConsumerState<MobileTableQrScreen> createState() =>
      _MobileTableQrScreenState();
}

class _MobileTableQrScreenState extends ConsumerState<MobileTableQrScreen> {
  bool _loadingToken = true;
  bool _regenerating = false;
  bool _sharing = false;
  bool _printing = false;
  String? _qrToken;
  Object? _loadError;

  @override
  void initState() {
    super.initState();
    Future.microtask(_loadToken);
  }

  Future<void> _loadToken() async {
    setState(() {
      _loadingToken = true;
      _loadError = null;
    });
    try {
      final result = await ref
          .read(tableQrServiceProvider)
          .getOrCreateQrToken(widget.table.id);
      if (!mounted) return;
      setState(() {
        _qrToken = result.qrToken;
        _loadingToken = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loadError = e;
        _loadingToken = false;
      });
    }
  }

  Future<void> _regenerate() async {
    final l10n = context.l10n;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(l10n.tableQrRegenerateConfirmTitle),
        content: Text(l10n.tableQrRegenerateConfirmMessage),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: Text(l10n.commonCancel),
          ),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: PosTheme.errorRed),
            onPressed: () => Navigator.of(ctx).pop(true),
            child: Text(l10n.tableQrRegenerateTooltip),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    if (!mounted) return;

    setState(() => _regenerating = true);
    final messenger = ScaffoldMessenger.of(context);
    try {
      final result = await ref
          .read(tableQrServiceProvider)
          .regenerateQrToken(widget.table.id);
      if (!mounted) return;
      setState(() {
        _qrToken = result.qrToken;
        _regenerating = false;
      });
      messenger.showSnackBar(
        SnackBar(
          content: Text(l10n.tableQrRegenerateSuccess),
          backgroundColor: PosTheme.successGreen,
        ),
      );
    } catch (e) {
      if (!mounted) return;
      setState(() => _regenerating = false);
      messenger.showSnackBar(
        SnackBar(
          content: Text(l10n.tableQrRegenerateFailed('$e')),
          backgroundColor: PosTheme.errorRed,
        ),
      );
    }
  }

  Future<void> _sharePdf(
    String? businessName,
    String qrData,
    String scanLabel,
  ) async {
    setState(() => _sharing = true);
    final messenger = ScaffoldMessenger.of(context);
    final l10n = context.l10n;
    try {
      final bytes = await TableQrPdf.build(
        context: context,
        businessName: businessName,
        tableName: widget.table.displayName,
        section: widget.table.section,
        qrData: qrData,
        scanLabel: scanLabel,
      );
      if (!mounted) return;
      await Printing.sharePdf(
        bytes: bytes,
        filename: 'table_${widget.table.tableNumber}_qr.pdf',
      );
    } catch (e) {
      if (mounted) {
        messenger.showSnackBar(
          SnackBar(
            content: Text(l10n.tableQrShareFailed('$e')),
            backgroundColor: PosTheme.errorRed,
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _sharing = false);
    }
  }

  Future<void> _printOrSavePdf(
    String? businessName,
    String qrData,
    String scanLabel,
  ) async {
    setState(() => _printing = true);
    final messenger = ScaffoldMessenger.of(context);
    final l10n = context.l10n;
    try {
      final bytes = await TableQrPdf.build(
        context: context,
        businessName: businessName,
        tableName: widget.table.displayName,
        section: widget.table.section,
        qrData: qrData,
        scanLabel: scanLabel,
      );
      if (!mounted) return;
      await Printing.layoutPdf(
        onLayout: (_) => bytes,
        name: 'table_${widget.table.tableNumber}_qr.pdf',
      );
    } catch (e) {
      if (mounted) {
        messenger.showSnackBar(
          SnackBar(
            content: Text(l10n.tableQrPrintFailed('$e')),
            backgroundColor: PosTheme.errorRed,
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _printing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final companyAsync = ref.watch(companyProfileProvider);

    return Scaffold(
      appBar: AppBar(
        title: Text(l10n.tableQrTitle),
        actions: [
          IconButton(
            tooltip: l10n.tableQrRegenerateTooltip,
            icon: (_regenerating)
                ? const SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: Colors.white,
                    ),
                  )
                : const Icon(Icons.refresh),
            onPressed: (_loadingToken || _regenerating || _qrToken == null)
                ? null
                : _regenerate,
          ),
        ],
      ),
      body: SafeArea(
        child: _buildBody(context, l10n, companyAsync),
      ),
    );
  }

  Widget _buildBody(
    BuildContext context,
    AppLocalizations l10n,
    AsyncValue<Map<String, dynamic>> companyAsync,
  ) {
    if (_loadingToken || companyAsync.isLoading) {
      return const FormSectionSkeleton(sectionCount: 1);
    }

    if (_loadError != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(PosTheme.spacingLg),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                l10n.tableQrLoadFailed('$_loadError'),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: PosTheme.spacingMd),
              FilledButton(
                onPressed: _loadToken,
                child: Text(l10n.commonRetry),
              ),
            ],
          ),
        ),
      );
    }

    if (companyAsync.hasError) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(PosTheme.spacingLg),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                '${l10n.commonError}: ${companyAsync.error}',
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: PosTheme.spacingMd),
              FilledButton(
                onPressed: () => ref.invalidate(companyProfileProvider),
                child: Text(l10n.commonRetry),
              ),
            ],
          ),
        ),
      );
    }

    final company = companyAsync.value ?? const {};
    final businessName = (company['businessName'] as String?)?.trim();
    final menuBaseUrl = company['menuBaseUrl'] as String?;
    final qrToken = _qrToken;

    final qrData =
        qrToken == null ? null : TableQrUrl.build(menuBaseUrl, qrToken);

    if (qrData == null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(PosTheme.spacingLg),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                Icons.link_off,
                size: 40,
                color: PosTheme.textHintOf(context),
              ),
              const SizedBox(height: PosTheme.spacingMd),
              Text(
                l10n.tableQrMenuUrlNotConfigured,
                textAlign: TextAlign.center,
                style: TextStyle(color: PosTheme.textSecondaryOf(context)),
              ),
            ],
          ),
        ),
      );
    }

    final scanLabel = l10n.tableQrScanToOrder;
    final busy = _sharing || _printing;

    return SingleChildScrollView(
      padding: const EdgeInsets.all(PosTheme.spacingLg),
      child: Column(
        children: [
          TableQrCardContent(
            businessName: businessName,
            tableName: widget.table.displayName,
            section: widget.table.section,
            qrData: qrData,
            scanLabel: scanLabel,
          ),
          const SizedBox(height: PosTheme.spacingXl),
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: busy
                      ? null
                      : () => _sharePdf(businessName, qrData, scanLabel),
                  icon: _sharing
                      ? const SizedBox(
                          width: 16,
                          height: 16,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : const Icon(Icons.ios_share),
                  label: Text(l10n.tableQrShare),
                ),
              ),
              const SizedBox(width: PosTheme.spacingMd),
              Expanded(
                child: FilledButton.icon(
                  onPressed: busy
                      ? null
                      : () => _printOrSavePdf(businessName, qrData, scanLabel),
                  icon: _printing
                      ? const SizedBox(
                          width: 16,
                          height: 16,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: Colors.white,
                          ),
                        )
                      : const Icon(Icons.print_outlined),
                  label: Text(l10n.commonSavePdf),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
