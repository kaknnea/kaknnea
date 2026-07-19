import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/pos_theme.dart';
import '../../../core/providers/theme_provider.dart';
import '../../../core/services/api_service.dart';
import '../services/settings_service.dart';

class SettingsModulesScreen extends ConsumerStatefulWidget {
  const SettingsModulesScreen({super.key});

  @override
  ConsumerState<SettingsModulesScreen> createState() =>
      _SettingsModulesScreenState();
}

class _SettingsModulesScreenState extends ConsumerState<SettingsModulesScreen> {
  bool _loading = true;
  String? _error;
  List<Map<String, dynamic>> _paymentMethods = const [];
  List<Map<String, dynamic>> _currencies = const [];

  bool _savingGeneral = false;
  bool _savingCompany = false;
  bool _savingTax = false;
  bool _savingPrinters = false;

  late final TextEditingController _languageCtl;
  late final TextEditingController _currencyCtl;
  late final TextEditingController _receiptFooterCtl;
  late final TextEditingController _businessNameCtl;
  late final TextEditingController _addressCtl;
  late final TextEditingController _phoneCtl;
  late final TextEditingController _taxRatePercentCtl;
  late final TextEditingController _printerNameCtl;
  late final TextEditingController _printerTypeCtl;
  late final TextEditingController _printerAddressCtl;
  late final TextEditingController _printerFooterCtl;

  bool _requireShiftForSales = false;
  bool _showKhqr = false;
  bool _showTax = true;

  @override
  void initState() {
    super.initState();
    _languageCtl = TextEditingController();
    _currencyCtl = TextEditingController();
    _receiptFooterCtl = TextEditingController();
    _businessNameCtl = TextEditingController();
    _addressCtl = TextEditingController();
    _phoneCtl = TextEditingController();
    _taxRatePercentCtl = TextEditingController();
    _printerNameCtl = TextEditingController();
    _printerTypeCtl = TextEditingController();
    _printerAddressCtl = TextEditingController();
    _printerFooterCtl = TextEditingController();
    Future.microtask(_load);
  }

  @override
  void dispose() {
    _languageCtl.dispose();
    _currencyCtl.dispose();
    _receiptFooterCtl.dispose();
    _businessNameCtl.dispose();
    _addressCtl.dispose();
    _phoneCtl.dispose();
    _taxRatePercentCtl.dispose();
    _printerNameCtl.dispose();
    _printerTypeCtl.dispose();
    _printerAddressCtl.dispose();
    _printerFooterCtl.dispose();
    super.dispose();
  }

  /// Formats a 0-1 tax fraction from the backend as a percent string for
  /// display, e.g. 0.1 -> "10". Trims a trailing ".0" for whole numbers.
  String _fractionToPercentText(num fraction) {
    final percent = fraction * 100;
    if (percent == percent.roundToDouble()) {
      return percent.toInt().toString();
    }
    return percent.toString();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    final service = ref.read(settingsServiceProvider);
    try {
      final general = await service.getGeneral();
      final company = await service.getCompanyProfile();
      final tax = await service.getTax();
      final printers = await service.getPrinters();
      final paymentMethods = await service.getPaymentMethods();
      final currencies = await service.getCurrencies();

      _languageCtl.text = '${general['defaultLanguage'] ?? ''}';
      _currencyCtl.text = '${general['currency'] ?? ''}';
      _receiptFooterCtl.text = '${general['receiptFooter'] ?? ''}';
      _businessNameCtl.text = '${company['businessName'] ?? ''}';
      _addressCtl.text = '${company['address'] ?? ''}';
      _phoneCtl.text = '${company['phone'] ?? ''}';
      _taxRatePercentCtl.text =
          _fractionToPercentText(tax['taxRate'] as num? ?? 0);
      _printerNameCtl.text = '${printers['printerName'] ?? ''}';
      _printerTypeCtl.text = '${printers['printerType'] ?? ''}';
      _printerAddressCtl.text = '${printers['printerAddress'] ?? ''}';
      _printerFooterCtl.text = '${printers['invoiceFooter'] ?? ''}';
      _requireShiftForSales = general['requireShiftForSales'] as bool? ?? false;
      _showKhqr = general['showKhqr'] as bool? ?? false;
      _showTax = tax['showTax'] as bool? ?? true;
      _paymentMethods = List<Map<String, dynamic>>.from(paymentMethods);
      _currencies = List<Map<String, dynamic>>.from(currencies);
      setState(() => _loading = false);
    } catch (e) {
      setState(() {
        _loading = false;
        _error = e is ApiException ? e.message : e.toString();
      });
    }
  }

  Future<void> _saveGeneral() async {
    final service = ref.read(settingsServiceProvider);
    setState(() => _savingGeneral = true);
    try {
      await service.updateGeneral({
        'defaultLanguage': _languageCtl.text.trim(),
        'currency': _currencyCtl.text.trim(),
        'receiptFooter': _receiptFooterCtl.text.trim(),
        'showKhqr': _showKhqr,
        'requireShiftForSales': _requireShiftForSales,
      });
      _toast('General settings saved');
    } catch (e) {
      _toast(e is ApiException ? e.message : 'Failed to save: $e',
          isError: true);
    } finally {
      if (mounted) setState(() => _savingGeneral = false);
    }
  }

  Future<void> _saveCompany() async {
    if (_businessNameCtl.text.trim().isEmpty) {
      _toast('Business name is required', isError: true);
      return;
    }
    final service = ref.read(settingsServiceProvider);
    setState(() => _savingCompany = true);
    try {
      await service.updateCompanyProfile({
        'businessName': _businessNameCtl.text.trim(),
        'address': _addressCtl.text.trim(),
        'phone': _phoneCtl.text.trim(),
        'receiptFooter': _receiptFooterCtl.text.trim(),
      });
      _toast('Company profile saved');
    } catch (e) {
      _toast(e is ApiException ? e.message : 'Failed to save: $e',
          isError: true);
    } finally {
      if (mounted) setState(() => _savingCompany = false);
    }
  }

  Future<void> _saveTax() async {
    final percent = double.tryParse(_taxRatePercentCtl.text.trim());
    if (percent == null || percent < 0 || percent > 100) {
      _toast('Enter a tax rate between 0 and 100', isError: true);
      return;
    }
    final service = ref.read(settingsServiceProvider);
    setState(() => _savingTax = true);
    try {
      await service.updateTax({
        'taxRate': percent / 100,
        'showTax': _showTax,
      });
      _toast('Tax settings saved');
    } catch (e) {
      _toast(e is ApiException ? e.message : 'Failed to save: $e',
          isError: true);
    } finally {
      if (mounted) setState(() => _savingTax = false);
    }
  }

  Future<void> _savePrinters() async {
    final service = ref.read(settingsServiceProvider);
    setState(() => _savingPrinters = true);
    try {
      await service.updatePrinters({
        'printerName': _printerNameCtl.text.trim(),
        'printerType': _printerTypeCtl.text.trim(),
        'printerAddress': _printerAddressCtl.text.trim(),
        'invoiceFooter': _printerFooterCtl.text.trim(),
      });
      _toast('Printer settings saved');
    } catch (e) {
      _toast(e is ApiException ? e.message : 'Failed to save: $e',
          isError: true);
    } finally {
      if (mounted) setState(() => _savingPrinters = false);
    }
  }

  Future<void> _togglePaymentMethod(int index, bool active) async {
    final method = _paymentMethods[index];
    final id = method['id'];
    setState(() {
      _paymentMethods = List<Map<String, dynamic>>.from(_paymentMethods);
      _paymentMethods[index] = {...method, 'active': active};
    });
    try {
      final service = ref.read(settingsServiceProvider);
      await service.updatePaymentMethodStatus(id, active);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _paymentMethods = List<Map<String, dynamic>>.from(_paymentMethods);
        _paymentMethods[index] = method;
      });
      _toast(e is ApiException ? e.message : 'Failed to update: $e',
          isError: true);
    }
  }

  Future<void> _toggleCurrency(int index, bool active) async {
    final currency = _currencies[index];
    final id = currency['id'];
    setState(() {
      _currencies = List<Map<String, dynamic>>.from(_currencies);
      _currencies[index] = {...currency, 'active': active};
    });
    try {
      final service = ref.read(settingsServiceProvider);
      await service.updateCurrencyStatus(id, active);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _currencies = List<Map<String, dynamic>>.from(_currencies);
        _currencies[index] = currency;
      });
      _toast(e is ApiException ? e.message : 'Failed to update: $e',
          isError: true);
    }
  }

  void _toast(String message, {bool isError = false}) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: isError ? PosTheme.errorRed : null,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Settings'),
        actions: [
          IconButton(
            onPressed: _loading ? null : _load,
            icon: const Icon(Icons.refresh),
            tooltip: 'Reload',
          ),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? _ErrorView(message: _error!, onRetry: _load)
              : RefreshIndicator(
                  onRefresh: _load,
                  child: ListView(
                    padding: const EdgeInsets.all(PosTheme.spacingLg),
                    children: [
                      _SectionCard(
                        title: 'General',
                        icon: Icons.tune,
                        children: [
                          _textField(_languageCtl, 'Default language'),
                          _textField(_currencyCtl, 'Currency code'),
                          _textField(_receiptFooterCtl, 'Receipt footer'),
                          SwitchListTile(
                            value: _requireShiftForSales,
                            contentPadding: EdgeInsets.zero,
                            title: const Text('Require shift for sales'),
                            onChanged: (value) => setState(
                              () => _requireShiftForSales = value,
                            ),
                          ),
                          SwitchListTile(
                            value: _showKhqr,
                            contentPadding: EdgeInsets.zero,
                            title: const Text('Show KHQR on receipts'),
                            onChanged: (value) =>
                                setState(() => _showKhqr = value),
                          ),
                          SwitchListTile(
                            value: ref.watch(themeModeProvider).value ==
                                ThemeMode.dark,
                            contentPadding: EdgeInsets.zero,
                            secondary: Icon(
                              ref.watch(themeModeProvider).value ==
                                      ThemeMode.dark
                                  ? Icons.dark_mode
                                  : Icons.light_mode,
                              size: 20,
                            ),
                            title: const Text('Dark mode'),
                            onChanged: (value) {
                              ref.read(themeModeProvider.notifier).toggle();
                            },
                          ),
                          _saveButton(
                            'Save General',
                            _savingGeneral,
                            _saveGeneral,
                          ),
                        ],
                      ),
                      _SectionCard(
                        title: 'Company Profile',
                        icon: Icons.storefront_outlined,
                        children: [
                          _textField(_businessNameCtl, 'Business name'),
                          _textField(_addressCtl, 'Address'),
                          _textField(
                            _phoneCtl,
                            'Phone',
                            keyboardType: TextInputType.phone,
                          ),
                          _saveButton(
                            'Save Company',
                            _savingCompany,
                            _saveCompany,
                          ),
                        ],
                      ),
                      _SectionCard(
                        title: 'Tax',
                        icon: Icons.receipt_long_outlined,
                        children: [
                          _textField(
                            _taxRatePercentCtl,
                            'Tax rate',
                            keyboardType: const TextInputType.numberWithOptions(
                              decimal: true,
                            ),
                            inputFormatters: [
                              FilteringTextInputFormatter.allow(
                                RegExp(r'^\d*\.?\d*'),
                              ),
                            ],
                            suffixText: '%',
                          ),
                          SwitchListTile(
                            value: _showTax,
                            contentPadding: EdgeInsets.zero,
                            title: const Text('Show tax on documents'),
                            onChanged: (value) =>
                                setState(() => _showTax = value),
                          ),
                          _saveButton('Save Tax', _savingTax, _saveTax),
                        ],
                      ),
                      _SectionCard(
                        title: 'Printers',
                        icon: Icons.print_outlined,
                        children: [
                          _textField(_printerNameCtl, 'Printer name'),
                          _textField(_printerTypeCtl, 'Printer type'),
                          _textField(_printerAddressCtl, 'Printer address'),
                          _textField(_printerFooterCtl, 'Invoice footer'),
                          _saveButton(
                            'Save Printers',
                            _savingPrinters,
                            _savePrinters,
                          ),
                        ],
                      ),
                      _SectionCard(
                        title: 'Payment Methods',
                        icon: Icons.payments_outlined,
                        children: _paymentMethods.isEmpty
                            ? [_emptyState('No payment methods configured')]
                            : _paymentMethods
                                .asMap()
                                .entries
                                .map(
                                  (entry) => _PaymentMethodTile(
                                    name: '${entry.value['name']}',
                                    code: '${entry.value['code']}',
                                    isCash: entry.value['cash'] == true ||
                                        entry.value['isCash'] == true,
                                    active: entry.value['active'] == true,
                                    onToggle: (value) => _togglePaymentMethod(
                                      entry.key,
                                      value,
                                    ),
                                  ),
                                )
                                .toList(),
                      ),
                      _SectionCard(
                        title: 'POS Settings',
                        icon: Icons.point_of_sale,
                        children: [
                          ListTile(
                            contentPadding: EdgeInsets.zero,
                            leading: Container(
                              width: 40,
                              height: 40,
                              decoration: BoxDecoration(
                                color: PosTheme.primaryGreen.withOpacity(0.1),
                                borderRadius: BorderRadius.circular(8),
                              ),
                              child: const Icon(
                                Icons.grid_view,
                                color: PosTheme.primaryGreen,
                                size: 20,
                              ),
                            ),
                            title: const Text('Sale Screen & Receipts'),
                            subtitle: const Text('Layout, rounding, printing'),
                            trailing: const Icon(Icons.chevron_right),
                            onTap: () => Navigator.of(context)
                                .pushNamed('/pos-settings'),
                          ),
                        ],
                      ),
                      _SectionCard(
                        title: 'Currencies',
                        icon: Icons.currency_exchange,
                        children: _currencies.isEmpty
                            ? [_emptyState('No currencies configured')]
                            : _currencies
                                .asMap()
                                .entries
                                .map(
                                  (entry) => SwitchListTile(
                                    dense: true,
                                    contentPadding: EdgeInsets.zero,
                                    value: entry.value['active'] == true,
                                    title: Text(
                                      '${entry.value['code']} ${entry.value['symbol'] ?? ''}',
                                    ),
                                    subtitle: Text('${entry.value['name']}'
                                        '${entry.value['defaultCurrency'] == true ? ' · Default' : ''}'),
                                    onChanged: (value) =>
                                        _toggleCurrency(entry.key, value),
                                  ),
                                )
                                .toList(),
                      ),
                    ],
                  ),
                ),
    );
  }

  Widget _emptyState(String message) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: PosTheme.spacingMd),
      child: Text(
        message,
        style: const TextStyle(color: PosTheme.textSecondary),
      ),
    );
  }

  Widget _textField(
    TextEditingController controller,
    String label, {
    TextInputType? keyboardType,
    List<TextInputFormatter>? inputFormatters,
    String? suffixText,
  }) {
    return Padding(
      padding: const EdgeInsets.only(bottom: PosTheme.spacingMd),
      child: TextField(
        controller: controller,
        keyboardType: keyboardType,
        inputFormatters: inputFormatters,
        decoration: InputDecoration(
          labelText: label,
          suffixText: suffixText,
        ),
      ),
    );
  }

  Widget _saveButton(
      String label, bool saving, Future<void> Function() onPressed) {
    return Align(
      alignment: Alignment.centerRight,
      child: ElevatedButton(
        onPressed: saving ? null : onPressed,
        child: saving
            ? const SizedBox(
                width: 16,
                height: 16,
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  color: Colors.white,
                ),
              )
            : Text(label),
      ),
    );
  }
}

class _ErrorView extends StatelessWidget {
  const _ErrorView({required this.message, required this.onRetry});

  final String message;
  final Future<void> Function() onRetry;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(PosTheme.spacingXl),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(
              Icons.error_outline,
              color: PosTheme.errorRed,
              size: 40,
            ),
            const SizedBox(height: PosTheme.spacingMd),
            Text(
              message,
              textAlign: TextAlign.center,
              style: const TextStyle(color: PosTheme.textSecondary),
            ),
            const SizedBox(height: PosTheme.spacingLg),
            OutlinedButton.icon(
              onPressed: onRetry,
              icon: const Icon(Icons.refresh),
              label: const Text('Retry'),
            ),
          ],
        ),
      ),
    );
  }
}

class _SectionCard extends StatelessWidget {
  const _SectionCard({
    required this.title,
    required this.icon,
    required this.children,
  });

  final String title;
  final IconData icon;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: PosTheme.spacingLg),
      padding: const EdgeInsets.all(PosTheme.spacingLg),
      decoration: BoxDecoration(
        color: PosTheme.backgroundCard,
        borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
        border: Border.all(color: PosTheme.borderColor),
        boxShadow: PosTheme.cardShadow,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(icon, size: 20, color: PosTheme.primaryGreenDark),
              const SizedBox(width: PosTheme.spacingSm),
              Text(
                title,
                style: const TextStyle(
                  fontSize: PosTheme.fontSizeLg,
                  fontWeight: FontWeight.w700,
                  color: PosTheme.textPrimary,
                ),
              ),
            ],
          ),
          const SizedBox(height: PosTheme.spacingMd),
          ...children,
        ],
      ),
    );
  }
}

/// A styled payment method tile matching Loyverse / POS screen icons.
class _PaymentMethodTile extends StatelessWidget {
  const _PaymentMethodTile({
    required this.name,
    required this.code,
    required this.isCash,
    required this.active,
    required this.onToggle,
  });

  final String name;
  final String code;
  final bool isCash;
  final bool active;
  final ValueChanged<bool> onToggle;

  @override
  Widget build(BuildContext context) {
    final iconData = _iconForCode(code);
    final color = _colorForCode(code);

    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      decoration: BoxDecoration(
        color: active ? Colors.white : PosTheme.backgroundPage,
        borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
        border: Border.all(
          color: active ? PosTheme.borderColor : PosTheme.dividerColor,
        ),
      ),
      child: ListTile(
        dense: true,
        contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 2),
        leading: Container(
          width: 40,
          height: 40,
          decoration: BoxDecoration(
            color: active ? color.withOpacity(0.12) : Colors.grey.shade100,
            borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
          ),
          child: Icon(
            iconData,
            color: active ? color : PosTheme.textHint,
            size: 20,
          ),
        ),
        title: Text(
          name,
          style: TextStyle(
            fontWeight: FontWeight.w600,
            fontSize: 14,
            color: active ? PosTheme.textPrimary : PosTheme.textHint,
          ),
        ),
        subtitle: Text(
          code,
          style: TextStyle(
            fontSize: 11,
            color: active ? PosTheme.textHint : PosTheme.textHint,
          ),
        ),
        trailing: Switch(
          value: active,
          activeColor: PosTheme.primaryGreen,
          onChanged: onToggle,
        ),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
        ),
      ),
    );
  }

  static IconData _iconForCode(String code) {
    switch (code.toUpperCase()) {
      case 'CASH':
        return Icons.money;
      case 'CARD':
        return Icons.credit_card;
      case 'ABA':
        return Icons.phone_android;
      case 'KHQR':
        return Icons.qr_code;
      case 'BANK_TRANSFER':
        return Icons.account_balance;
      case 'WING':
        return Icons.phone_iphone;
      case 'ACLEDA':
        return Icons.account_balance;
      case 'CHECK':
        return Icons.receipt;
      case 'MOBILE_WALLET':
        return Icons.mobile_friendly;
      default:
        return Icons.payment;
    }
  }

  static Color _colorForCode(String code) {
    switch (code.toUpperCase()) {
      case 'CASH':
        return const Color(0xFF4CAF50);
      case 'CARD':
        return const Color(0xFF2196F3);
      case 'ABA':
        return const Color(0xFFE91E63);
      case 'KHQR':
        return const Color(0xFF9C27B0);
      case 'BANK_TRANSFER':
        return const Color(0xFF607D8B);
      case 'WING':
        return const Color(0xFFFF5722);
      case 'ACLEDA':
        return const Color(0xFF795548);
      case 'CHECK':
        return const Color(0xFFFF9800);
      case 'MOBILE_WALLET':
        return const Color(0xFF00BCD4);
      default:
        return const Color(0xFF9E9E9E);
    }
  }
}
