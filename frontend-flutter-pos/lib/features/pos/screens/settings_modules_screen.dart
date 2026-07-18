import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/pos_theme.dart';
import '../services/settings_service.dart';

class SettingsModulesScreen extends ConsumerStatefulWidget {
  const SettingsModulesScreen({super.key});

  @override
  ConsumerState<SettingsModulesScreen> createState() =>
      _SettingsModulesScreenState();
}

class _SettingsModulesScreenState
    extends ConsumerState<SettingsModulesScreen> {
  bool _loading = true;
  bool _saving = false;
  String? _error;
  List<Map<String, dynamic>> _paymentMethods = const [];
  List<Map<String, dynamic>> _currencies = const [];

  late final TextEditingController _languageCtl;
  late final TextEditingController _currencyCtl;
  late final TextEditingController _receiptFooterCtl;
  late final TextEditingController _businessNameCtl;
  late final TextEditingController _addressCtl;
  late final TextEditingController _phoneCtl;
  late final TextEditingController _taxRateCtl;
  late final TextEditingController _printerNameCtl;
  late final TextEditingController _printerTypeCtl;
  late final TextEditingController _printerAddressCtl;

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
    _taxRateCtl = TextEditingController();
    _printerNameCtl = TextEditingController();
    _printerTypeCtl = TextEditingController();
    _printerAddressCtl = TextEditingController();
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
    _taxRateCtl.dispose();
    _printerNameCtl.dispose();
    _printerTypeCtl.dispose();
    _printerAddressCtl.dispose();
    super.dispose();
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
      _taxRateCtl.text = '${tax['taxRate'] ?? 0}';
      _printerNameCtl.text = '${printers['printerName'] ?? ''}';
      _printerTypeCtl.text = '${printers['printerType'] ?? ''}';
      _printerAddressCtl.text = '${printers['printerAddress'] ?? ''}';
      _requireShiftForSales = general['requireShiftForSales'] as bool? ?? false;
      _showKhqr = general['showKhqr'] as bool? ?? false;
      _showTax = tax['showTax'] as bool? ?? true;
      _paymentMethods = paymentMethods;
      _currencies = currencies;
      setState(() => _loading = false);
    } catch (e) {
      setState(() {
        _loading = false;
        _error = e.toString();
      });
    }
  }

  Future<void> _saveGeneral() async {
    final service = ref.read(settingsServiceProvider);
    setState(() => _saving = true);
    try {
      await service.updateGeneral({
        'defaultLanguage': _languageCtl.text.trim(),
        'currency': _currencyCtl.text.trim(),
        'receiptFooter': _receiptFooterCtl.text.trim(),
        'showKhqr': _showKhqr,
        'requireShiftForSales': _requireShiftForSales,
      });
      _toast('General settings saved');
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _saveCompany() async {
    final service = ref.read(settingsServiceProvider);
    setState(() => _saving = true);
    try {
      await service.updateCompanyProfile({
        'businessName': _businessNameCtl.text.trim(),
        'address': _addressCtl.text.trim(),
        'phone': _phoneCtl.text.trim(),
        'receiptFooter': _receiptFooterCtl.text.trim(),
      });
      _toast('Company profile saved');
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _saveTax() async {
    final service = ref.read(settingsServiceProvider);
    setState(() => _saving = true);
    try {
      await service.updateTax({
        'taxRate': double.tryParse(_taxRateCtl.text.trim()) ?? 0,
        'showTax': _showTax,
      });
      _toast('Tax settings saved');
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _savePrinters() async {
    final service = ref.read(settingsServiceProvider);
    setState(() => _saving = true);
    try {
      await service.updatePrinters({
        'printerName': _printerNameCtl.text.trim(),
        'printerType': _printerTypeCtl.text.trim(),
        'printerAddress': _printerAddressCtl.text.trim(),
        'invoiceFooter': _receiptFooterCtl.text.trim(),
      });
      _toast('Printer settings saved');
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  void _toast(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(message)),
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
          ),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? Center(child: Text(_error!))
              : ListView(
                  padding: const EdgeInsets.all(16),
                  children: [
                    _SectionCard(
                      title: 'General',
                      children: [
                        _textField(_languageCtl, 'Default language'),
                        _textField(_currencyCtl, 'Currency code'),
                        _textField(_receiptFooterCtl, 'Receipt footer'),
                        SwitchListTile(
                          value: _requireShiftForSales,
                          title: const Text('Require shift for sales'),
                          onChanged: (value) => setState(
                            () => _requireShiftForSales = value,
                          ),
                        ),
                        SwitchListTile(
                          value: _showKhqr,
                          title: const Text('Show KHQR on receipts'),
                          onChanged: (value) => setState(() => _showKhqr = value),
                        ),
                        _saveButton('Save General', _saveGeneral),
                      ],
                    ),
                    _SectionCard(
                      title: 'Company Profile',
                      children: [
                        _textField(_businessNameCtl, 'Business name'),
                        _textField(_addressCtl, 'Address'),
                        _textField(_phoneCtl, 'Phone'),
                        _saveButton('Save Company', _saveCompany),
                      ],
                    ),
                    _SectionCard(
                      title: 'Tax',
                      children: [
                        _textField(_taxRateCtl, 'Tax rate'),
                        SwitchListTile(
                          value: _showTax,
                          title: const Text('Show tax on documents'),
                          onChanged: (value) => setState(() => _showTax = value),
                        ),
                        _saveButton('Save Tax', _saveTax),
                      ],
                    ),
                    _SectionCard(
                      title: 'Printers',
                      children: [
                        _textField(_printerNameCtl, 'Printer name'),
                        _textField(_printerTypeCtl, 'Printer type'),
                        _textField(_printerAddressCtl, 'Printer address'),
                        _saveButton('Save Printers', _savePrinters),
                      ],
                    ),
                    _SectionCard(
                      title: 'Payment Methods',
                      children: _paymentMethods
                          .map(
                            (method) => ListTile(
                              dense: true,
                              contentPadding: EdgeInsets.zero,
                              title: Text('${method['name']}'),
                              subtitle: Text('${method['code']}'),
                              trailing: Text(
                                method['active'] == true ? 'Active' : 'Inactive',
                              ),
                            ),
                          )
                          .toList(),
                    ),
                    _SectionCard(
                      title: 'Currencies',
                      children: _currencies
                          .map(
                            (currency) => ListTile(
                              dense: true,
                              contentPadding: EdgeInsets.zero,
                              title: Text(
                                '${currency['code']} ${currency['symbol'] ?? ''}',
                              ),
                              subtitle: Text('${currency['name']}'),
                              trailing: Text(
                                currency['defaultCurrency'] == true
                                    ? 'Default'
                                    : '',
                              ),
                            ),
                          )
                          .toList(),
                    ),
                  ],
                ),
    );
  }

  Widget _textField(TextEditingController controller, String label) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: TextField(
        controller: controller,
        decoration: InputDecoration(
          labelText: label,
          border: const OutlineInputBorder(),
        ),
      ),
    );
  }

  Widget _saveButton(String label, Future<void> Function() onPressed) {
    return Align(
      alignment: Alignment.centerRight,
      child: ElevatedButton(
        onPressed: _saving ? null : onPressed,
        child: Text(label),
      ),
    );
  }
}

class _SectionCard extends StatelessWidget {
  const _SectionCard({required this.title, required this.children});

  final String title;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
        border: Border.all(color: PosTheme.borderColor),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: const TextStyle(
              fontSize: 16,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 12),
          ...children,
        ],
      ),
    );
  }
}
