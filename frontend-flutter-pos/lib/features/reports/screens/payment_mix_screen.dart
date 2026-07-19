import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/config/pos_theme.dart';
import '../services/report_service.dart';
import '../models/report_models.dart';

/// Payment Mix — revenue breakdown by payment method.
class PaymentMixScreen extends ConsumerStatefulWidget {
  const PaymentMixScreen({super.key});

  @override
  ConsumerState<PaymentMixScreen> createState() => _PaymentMixScreenState();
}

class _PaymentMixScreenState extends ConsumerState<PaymentMixScreen> {
  String _from = _fmt(DateTime.now().subtract(const Duration(days: 30)));
  String _to = _fmt(DateTime.now());
  List<PaymentBreakdown> _data = [];
  bool _loading = false;
  String? _error;

  static String _fmt(DateTime d) =>
      '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final svc = ref.read(reportServiceProvider);
      final data = await svc.paymentMix(from: _from, to: _to);
      setState(() {
        _data = data;
        _loading = false;
      });
    } catch (e) {
      setState(() {
        _error = e.toString();
        _loading = false;
      });
    }
  }

  Future<void> _pickRange() async {
    final from = DateTime.tryParse(_from) ?? DateTime.now();
    final to = DateTime.tryParse(_to) ?? DateTime.now();
    final range = await showDateRangePicker(
      context: context,
      firstDate: DateTime(2020),
      lastDate: DateTime.now(),
      initialDateRange: DateTimeRange(start: from, end: to),
    );
    if (range != null) {
      setState(() {
        _from = _fmt(range.start);
        _to = _fmt(range.end);
      });
      _load();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Payment Mix'),
        backgroundColor: PosTheme.primaryGreen,
        foregroundColor: Colors.white,
        elevation: 0,
        actions: [
          IconButton(
              icon: const Icon(Icons.date_range),
              onPressed: _pickRange,
              tooltip: 'Date range'),
          IconButton(
              icon: const Icon(Icons.refresh),
              onPressed: _load,
              tooltip: 'Refresh'),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? _errorView()
              : _data.isEmpty
                  ? const Center(
                      child: Text('No data for this period',
                          style: TextStyle(color: PosTheme.textHint)))
                  : _buildContent(),
    );
  }

  Widget _errorView() => Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.error_outline,
                  size: 48, color: PosTheme.errorRed),
              const SizedBox(height: 12),
              Text(_error!,
                  textAlign: TextAlign.center,
                  style: const TextStyle(color: PosTheme.errorRed)),
              const SizedBox(height: 16),
              ElevatedButton(onPressed: _load, child: const Text('Retry')),
            ],
          ),
        ),
      );

  Widget _buildContent() {
    final total = _data.fold<double>(0, (s, p) => s + p.total);
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Center(
            child: Text('$_from — $_to',
                style: const TextStyle(
                    fontSize: 13,
                    color: PosTheme.textHint,
                    fontWeight: FontWeight.w600)),
          ),
          const SizedBox(height: 16),
          ..._data.map((p) {
            final pct = total > 0 ? p.total / total * 100 : 0.0;
            return Card(
              margin: const EdgeInsets.only(bottom: 8),
              elevation: 0,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(10),
                side: const BorderSide(color: PosTheme.dividerColor),
              ),
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Row(
                  children: [
                    Container(
                      width: 48,
                      height: 48,
                      decoration: BoxDecoration(
                        color: _pmColor(p.method).withOpacity(0.12),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Icon(_pmIcon(p.method),
                          color: _pmColor(p.method), size: 24),
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(p.method,
                              style: const TextStyle(
                                  fontWeight: FontWeight.w600,
                                  color: PosTheme.textPrimary)),
                          const SizedBox(height: 4),
                          ClipRRect(
                            borderRadius: BorderRadius.circular(3),
                            child: LinearProgressIndicator(
                              value: pct / 100,
                              backgroundColor: PosTheme.dividerColor,
                              color: _pmColor(p.method),
                              minHeight: 5,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 12),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Text('\$${_fmtNum(p.total)}',
                            style: const TextStyle(
                                fontWeight: FontWeight.bold,
                                color: PosTheme.textPrimary)),
                        Text('${pct.toStringAsFixed(1)}%',
                            style: const TextStyle(
                                fontSize: 12, color: PosTheme.textHint)),
                      ],
                    ),
                  ],
                ),
              ),
            );
          }),
          const SizedBox(height: 16),
          Center(
            child: Text('Total: \$${_fmtNum(total)}',
                style: const TextStyle(
                    fontWeight: FontWeight.bold,
                    fontSize: 16,
                    color: PosTheme.textPrimary)),
          ),
        ],
      ),
    );
  }

  IconData _pmIcon(String m) {
    switch (m.toLowerCase()) {
      case 'cash':
        return Icons.money_rounded;
      case 'card':
      case 'credit_card':
      case 'debit_card':
        return Icons.credit_card_rounded;
      case 'aba':
      case 'khqr':
      case 'qr':
        return Icons.qr_code_rounded;
      case 'credit':
        return Icons.account_balance_rounded;
      case 'transfer':
      case 'bank_transfer':
        return Icons.swap_horiz_rounded;
      default:
        return Icons.payment_rounded;
    }
  }

  Color _pmColor(String m) {
    switch (m.toLowerCase()) {
      case 'cash':
        return const Color(0xFF2E7D32);
      case 'card':
      case 'credit_card':
      case 'debit_card':
        return const Color(0xFF1565C0);
      case 'aba':
      case 'khqr':
      case 'qr':
        return const Color(0xFF6A1B9A);
      case 'credit':
        return const Color(0xFFE65100);
      case 'transfer':
      case 'bank_transfer':
        return const Color(0xFF00838F);
      default:
        return const Color(0xFF546E7A);
    }
  }

  String _fmtNum(double v) => v.toStringAsFixed(2);
}
