import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/config/pos_theme.dart';
import '../../../core/utils/l10n_extensions.dart';
import '../../pos/screens/x_report_screen.dart';
import '../../pos/screens/z_report_select_screen.dart';
import 'daily_report_screen.dart';
import 'sales_summary_report_screen.dart';
import 'sales_report_screen.dart';
import 'category_performance_screen.dart';
import '../../finance/models/finance_models.dart';
import '../../finance/screens/finance_entries_screen.dart';
import 'cogs_report_screen.dart';
import 'income_report_screen.dart';
import 'monthly_sales_screen.dart';
import 'profit_loss_screen.dart';
import 'purchase_cost_screen.dart';
import 'top_products_screen.dart';
import 'payment_mix_screen.dart';
import 'cashier_performance_screen.dart';
import 'stock_movement_screen.dart';
import 'sales_by_item_screen.dart';
import 'sales_by_modifier_screen.dart';
import 'discounts_screen.dart';
import 'taxes_screen.dart';
import '../../../core/providers/auth_provider.dart';
import '../../../core/utils/financial_access.dart';

/// Reports hub — Loyverse-inspired main reports menu with categorized cards.
class ReportsHubScreen extends ConsumerWidget {
  const ReportsHubScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    // Income and expenses follow REPORTS_VIEW / EXPENSE_VIEW; profit, COGS and purchase cost need COST_VIEW.
    final user = ref.watch(currentUserProvider);
    final canViewIncome = FinancialAccess.canViewFinancialReports(user);
    final canViewCost = FinancialAccess.canViewCost(user);
    final canViewExpenses = FinancialAccess.canViewExpenses(user);
    final canViewFinancial = canViewIncome || canViewCost || canViewExpenses;
    return Scaffold(
      appBar: AppBar(
        title: Text(context.l10n.reportsTitle),
        backgroundColor: PosTheme.primaryGreen,
        foregroundColor: Colors.white,
        elevation: 0,
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          // ── Sales Reports section ──
          _sectionHeader(context, context.l10n.reportsHubSalesReportsSection,
              Icons.trending_up),
          const SizedBox(height: 8),
          _reportCard(
            context,
            icon: Icons.date_range_rounded,
            title: context.l10n.reportsSalesSummary,
            subtitle: context.l10n.reportsHubSalesSummarySubtitle,
            color: const Color(0xFF2E7D32),
            onTap: () => _push(context, const SalesSummaryReportScreen()),
          ),
          _reportCard(
            context,
            icon: Icons.inventory_rounded,
            title: context.l10n.reportsSalesByItem,
            subtitle: context.l10n.reportsHubSalesByItemSubtitle,
            color: const Color(0xFF388E3C),
            onTap: () => _push(context, const SalesByItemScreen()),
          ),
          _reportCard(
            context,
            icon: Icons.category_rounded,
            title: context.l10n.reportsSalesByCategory,
            subtitle: context.l10n.reportsHubSalesByCategorySubtitle,
            color: const Color(0xFF43A047),
            onTap: () => _push(context, const CategoryPerformanceScreen()),
          ),
          _reportCard(
            context,
            icon: Icons.person_rounded,
            title: context.l10n.cashierPerformanceTitle,
            subtitle: context.l10n.reportsHubSalesByCashierSubtitle,
            color: const Color(0xFF558B2F),
            onTap: () => _push(context, const CashierPerformanceScreen()),
          ),
          _reportCard(
            context,
            icon: Icons.payment_rounded,
            title: context.l10n.reportsSalesByPaymentType,
            subtitle: context.l10n.reportsHubPaymentMixSubtitle,
            color: const Color(0xFF81C784),
            onTap: () => _push(context, const PaymentMixScreen()),
          ),
          _reportCard(
            context,
            icon: Icons.receipt_long_rounded,
            title: context.l10n.navReceipts,
            subtitle: context.l10n.reportsHubReceiptsSubtitle,
            color: const Color(0xFF00695C),
            onTap: () => _push(context, const SalesReportScreen()),
          ),
          _reportCard(
            context,
            icon: Icons.tune_rounded,
            title: context.l10n.reportsHubSalesByModifierTitle,
            subtitle: context.l10n.reportsHubSalesByModifierSubtitle,
            color: const Color(0xFF00897B),
            onTap: () => _push(context, const SalesByModifierScreen()),
          ),
          _reportCard(
            context,
            icon: Icons.discount_rounded,
            title: context.l10n.reportsDiscounts,
            subtitle: context.l10n.reportsHubDiscountsSubtitle,
            color: const Color(0xFFEF6C00),
            onTap: () => _push(context, const DiscountsScreen()),
          ),
          _reportCard(
            context,
            icon: Icons.request_quote_rounded,
            title: context.l10n.reportsTaxes,
            subtitle: context.l10n.reportsHubTaxesSubtitle,
            color: const Color(0xFF6D4C41),
            onTap: () => _push(context, const TaxesScreen()),
          ),
          const SizedBox(height: 20),

          // ── Other Reports section ──
          _sectionHeader(context, context.l10n.reportsHubOtherReportsSection,
              Icons.insights_rounded),
          const SizedBox(height: 8),
          // X Report = the CURRENT shift on this register (read-only). Daily Report = a business day.
          _reportCard(
            context,
            icon: Icons.receipt_long_rounded,
            title: context.l10n.xReportTitle,
            subtitle: context.l10n.xReportHubSubtitle,
            color: const Color(0xFF00796B),
            onTap: () => _push(context, const XReportScreen()),
          ),
          // Z Report = the FINAL, stored report of a closed shift (pick the shift first).
          _reportCard(
            context,
            icon: Icons.lock_clock_rounded,
            title: context.l10n.zReportTitle,
            subtitle: context.l10n.zReportHubSubtitle,
            color: const Color(0xFF004D40),
            onTap: () => _push(context, const ZReportSelectScreen()),
          ),
          _reportCard(
            context,
            icon: Icons.summarize_rounded,
            title: context.l10n.reportsHubDailyReportTitle,
            subtitle: context.l10n.reportsHubDailyReportSubtitle,
            color: const Color(0xFF1B5E20),
            onTap: () => _push(context, const DailyReportScreen()),
          ),
          _reportCard(
            context,
            icon: Icons.star_rounded,
            title: context.l10n.reportsHubTopProductsTitle,
            subtitle: context.l10n.reportsHubTopProductsSubtitle,
            color: const Color(0xFF66BB6A),
            onTap: () => _push(context, const TopProductsScreen()),
          ),
          const SizedBox(height: 20),

          // ── Performance section ──
          // Note: Cashier Performance was upgraded in place and renamed
          // "Sales by Employee" — it now lives in the Sales Reports section
          // above (same CashierPerformanceScreen, not a duplicate screen).
          _sectionHeader(context, context.l10n.reportsHubPerformanceSection,
              Icons.people_outline),
          const SizedBox(height: 8),
          _reportCard(
            context,
            icon: Icons.calendar_month_rounded,
            title: context.l10n.reportsHubMonthlySalesTitle,
            subtitle: context.l10n.reportsHubMonthlySalesSubtitle,
            color: const Color(0xFF1976D2),
            onTap: () => _push(context, const MonthlySalesScreen()),
          ),
          const SizedBox(height: 20),

          // ── Inventory section ──
          _sectionHeader(
              context, context.l10n.navInventory, Icons.inventory_2_rounded),
          const SizedBox(height: 8),
          _reportCard(
            context,
            icon: Icons.swap_vert_rounded,
            title: context.l10n.reportsHubStockMovementsTitle,
            subtitle: context.l10n.reportsHubStockMovementsSubtitle,
            color: const Color(0xFF6A1B9A),
            onTap: () => _push(context, const StockMovementScreen()),
          ),
          const SizedBox(height: 20),

          // ── Profit & Costs section (REPORTS_VIEW) ──
          if (canViewFinancial) ...[
            _sectionHeader(context, context.l10n.reportsHubProfitCostSection,
                Icons.account_balance_wallet_outlined),
            const SizedBox(height: 8),
            if (canViewCost)
            _reportCard(
              context,
              icon: Icons.trending_up_rounded,
              title: context.l10n.reportsProfitLossTitle,
              subtitle: context.l10n.reportsProfitLossSubtitle,
              color: const Color(0xFF00695C),
              onTap: () => _push(context, const ProfitLossScreen()),
            ),
            if (canViewIncome)
            _reportCard(
              context,
              icon: Icons.point_of_sale_rounded,
              title: context.l10n.reportsIncomeTitle,
              subtitle: context.l10n.reportsIncomeSubtitle,
              color: const Color(0xFF2E7D32),
              onTap: () => _push(context, const IncomeReportScreen()),
            ),
            if (canViewCost)
            _reportCard(
              context,
              icon: Icons.inventory_2_outlined,
              title: context.l10n.reportsCogsTitle,
              subtitle: context.l10n.reportsCogsSubtitle,
              color: const Color(0xFFEF6C00),
              onTap: () => _push(context, const CogsReportScreen()),
            ),
            if (canViewExpenses)
            _reportCard(
              context,
              icon: Icons.receipt_long_outlined,
              title: context.l10n.financeExpensesTitle,
              subtitle: context.l10n.financeExpensesSubtitle,
              color: const Color(0xFFC62828),
              onTap: () => _push(context,
                  const FinanceEntriesScreen(kind: FinanceKind.expense)),
            ),
            if (canViewExpenses)
            _reportCard(
              context,
              icon: Icons.savings_outlined,
              title: context.l10n.financeOtherIncomeTitle,
              subtitle: context.l10n.financeOtherIncomeSubtitle,
              color: const Color(0xFF558B2F),
              onTap: () => _push(context,
                  const FinanceEntriesScreen(kind: FinanceKind.income)),
            ),
            if (canViewCost)
            _reportCard(
              context,
              icon: Icons.local_shipping_outlined,
              title: context.l10n.reportsPurchaseCostTitle,
              subtitle: context.l10n.reportsPurchaseCostSubtitle,
              color: const Color(0xFF0277BD),
              onTap: () => _push(context, const PurchaseCostScreen()),
            ),
            const SizedBox(height: 24),
          ],
          const SizedBox(height: 24),
        ],
      ),
    );
  }

  Widget _sectionHeader(BuildContext context, String title, IconData icon) {
    return Padding(
      padding: const EdgeInsets.only(left: 4, bottom: 4),
      child: Row(
        children: [
          Icon(icon, size: 18, color: PosTheme.textHint),
          const SizedBox(width: 8),
          Text(
            title,
            style: const TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w600,
              color: PosTheme.textHint,
              letterSpacing: 0.5,
            ),
          ),
        ],
      ),
    );
  }

  Widget _reportCard(
    BuildContext context, {
    required IconData icon,
    required String title,
    required String subtitle,
    required Color color,
    required VoidCallback onTap,
  }) {
    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: const BorderSide(color: PosTheme.dividerColor),
      ),
      child: InkWell(
        borderRadius: BorderRadius.circular(12),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
          child: Row(
            children: [
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  color: color.withOpacity(0.12),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Icon(icon, color: color, size: 22),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: const TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w600,
                        color: PosTheme.textPrimary,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      subtitle,
                      style: const TextStyle(
                        fontSize: 12,
                        color: PosTheme.textHint,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ),
              ),
              const Icon(Icons.chevron_right,
                  size: 20, color: PosTheme.textHint),
            ],
          ),
        ),
      ),
    );
  }

  void _push(BuildContext context, Widget screen) {
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => screen));
  }
}
