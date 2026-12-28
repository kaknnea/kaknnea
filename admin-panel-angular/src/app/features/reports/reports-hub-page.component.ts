import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18nService } from '../../core/services/i18n.service';
import { IconComponent } from '../../shared/components/icon/icon.component';

type ReportLink = {
  titleKey: string;
  descKey: string;
  icon: string;
  route?: string;
  queryParams?: Record<string, string>;
  status: 'live' | 'planned';
};

type ReportGroup = {
  titleKey: string;
  subtitleKey: string;
  items: ReportLink[];
};

@Component({
  selector: 'app-reports-hub-page',
  imports: [RouterLink, IconComponent],
  template: `
    <div class="reports-hub-page report-wide-page animate-slideUp">
      <section class="reports-hero">
        <div class="reports-hero-top">
          <div>
            <div class="reports-eyebrow">{{ t('reports.hub.label') }}</div>
            <h1>{{ t('reports.hub.title') }}</h1>
            <p>{{ t('reports.hub.subtitle') }}</p>
          </div>
        </div>
        <div class="reports-hero-metrics">
          <div>
            <strong>3</strong>
            <span>{{ t('reports.hub.metric.daily') }}</span>
          </div>
          <div>
            <strong>15</strong>
            <span>{{ t('reports.hub.metric.sales_cash') }}</span>
          </div>
          <div>
            <strong>8</strong>
            <span>{{ t('reports.hub.metric.inventory') }}</span>
          </div>
          <div>
            <strong>3</strong>
            <span>{{ t('reports.hub.metric.profit_cost') }}</span>
          </div>
        </div>
        <div class="reports-bar"><span></span><span></span><span></span><span></span></div>
      </section>

      <section class="reports-grid" data-testid="reports-hub-groups">
        @for (group of groups; track group) {
          <div class="reports-group" [attr.data-testid]="'report-group-' + group.titleKey">
            <div class="reports-group-title">{{ t(group.titleKey) }}</div>
            <div class="reports-group-subtitle">{{ t(group.subtitleKey) }}</div>
            <div class="reports-list">
              @for (item of group.items; track item) {
                <a
                  class="report-card"
                  [class.report-card-live]="item.status === 'live'"
                  [class.report-card-planned]="item.status === 'planned'"
                  [routerLink]="item.route || null"
                  [queryParams]="item.queryParams"
                  [attr.data-testid]="'report-card-' + item.titleKey"
                >
                  <app-icon
                    [name]="item.icon"
                    class="report-card-icon"
                    ariaHidden="true"
                  ></app-icon>
                  <div>
                    <div class="report-card-title">{{ t(item.titleKey) }}</div>
                    <div class="report-card-desc">{{ t(item.descKey) }}</div>
                  </div>
                  <span class="report-card-status" [class.is-live]="item.status === 'live'">
                    {{ t(item.status === 'live' ? 'reports.hub.live' : 'reports.hub.planned') }}
                  </span>
                </a>
              }
            </div>
          </div>
        }
      </section>
    </div>
  `,
  styles: [
    `
      .reports-hub-page {
        display: grid;
        gap: 1rem;
        width: 100%;
        padding: 0 1rem 5rem;
      }
      .reports-hero {
        display: grid;
        gap: 1rem;
        margin: 0 -1rem;
        padding: 1.35rem 1.5rem 1.25rem;
        border-bottom: 1px solid #d9e2ea;
        background: #eef3f4;
      }
      .reports-eyebrow {
        color: #4b5563;
        font-size: 0.75rem;
        font-weight: 800;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }
      .reports-hero h1 {
        margin: 0.25rem 0 0;
        color: #111827;
        font-size: clamp(1.45rem, 2vw, 1.9rem);
        line-height: 1.15;
        font-weight: 800;
      }
      .reports-hero p {
        margin: 0.4rem 0 0;
        max-width: 56rem;
        color: #4b5563;
        font-size: 0.95rem;
        font-weight: 600;
      }
      .reports-hero-metrics {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 0;
      }
      .reports-hero-metrics div {
        min-width: 0;
        padding: 0.45rem 1.25rem 0.35rem 0;
      }
      .reports-hero-metrics strong {
        display: block;
        color: #1f2937;
        font-size: clamp(1.1rem, 1.45vw, 1.45rem);
        line-height: 1.15;
        font-weight: 800;
      }
      .reports-hero-metrics span {
        display: block;
        margin-top: 0.25rem;
        color: #4b5563;
        font-size: 0.86rem;
        font-weight: 650;
      }
      .reports-bar {
        display: grid;
        grid-template-columns: 2.2fr 1.4fr 2.5fr 1fr;
        gap: 2px;
        height: 1.15rem;
        overflow: hidden;
        border-radius: 0.2rem;
        background: #cfd8dc;
      }
      .reports-bar span:nth-child(1) {
        background: #61a8e8;
      }
      .reports-bar span:nth-child(2) {
        background: #2ca01c;
      }
      .reports-bar span:nth-child(3) {
        background: #ff7a00;
      }
      .reports-bar span:nth-child(4) {
        background: #b9c0c4;
      }
      .reports-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 1rem;
      }
      .reports-group {
        border: 1px solid #d8dee3;
        border-radius: 0.5rem;
        background: #fff;
        padding: 1rem;
      }
      .reports-group-title {
        color: #111827;
        font-size: 0.92rem;
        font-weight: 800;
        letter-spacing: 0.03em;
        text-transform: uppercase;
      }
      .reports-group-subtitle {
        margin: 0.25rem 0 0.85rem;
        color: #64748b;
        font-size: 0.86rem;
        font-weight: 600;
      }
      .reports-list {
        display: grid;
        gap: 0.55rem;
      }
      .report-card {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr) auto;
        align-items: flex-start;
        gap: 0.75rem;
        min-height: 4.4rem;
        border: 1px solid #e5eaf0;
        border-radius: 0.45rem;
        padding: 0.8rem 0.9rem;
        text-decoration: none;
        color: inherit;
        background: #fff;
        transition:
          border-color 0.12s ease,
          background 0.12s ease,
          transform 0.12s ease;
      }
      .report-card-live:hover {
        border-color: #8bb8a9;
        background: #f8fafc;
        transform: translateY(-1px);
      }
      .report-card-planned {
        background: #f8fafc;
        opacity: 0.9;
        cursor: default;
        pointer-events: none;
      }
      .report-card-icon {
        width: 2rem;
        height: 2rem;
        border-radius: 0.45rem;
        background: #eaf4f0;
        color: #1f7a66;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }
      .report-card-title {
        font-size: 0.95rem;
        font-weight: 800;
        color: #0f172a;
      }
      .report-card-desc {
        margin-top: 0.25rem;
        font-size: 0.88rem;
        line-height: 1.45;
        color: #64748b;
      }
      .report-card-status {
        flex-shrink: 0;
        border-radius: 999px;
        padding: 0.28rem 0.62rem;
        font-size: 0.7rem;
        font-weight: 800;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        background: #e2e8f0;
        color: #475569;
      }
      .report-card-status.is-live {
        background: #dcfce7;
        color: #166534;
      }
      @media (max-width: 900px) {
        .reports-grid,
        .reports-hero-metrics {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class ReportsHubPageComponent {
  private i18n = inject(I18nService);

  readonly groups: ReportGroup[] = [
    {
      titleKey: 'reports.hub.group.operations',
      subtitleKey: 'reports.hub.group.operations_subtitle',
      items: [
        {
          titleKey: 'reports.hub.item.day_end',
          descKey: 'reports.hub.item.day_end_desc',
          icon: 'today',
          route: '/reports/day-end',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.shift',
          descKey: 'reports.hub.item.shift_desc',
          icon: 'schedule',
          route: '/reports/shifts',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.management_dashboard',
          descKey: 'reports.hub.item.management_dashboard_desc',
          icon: 'dashboard_customize',
          route: '/reports',
          status: 'live',
        },
      ],
    },
    {
      titleKey: 'reports.hub.group.sales',
      subtitleKey: 'reports.hub.group.sales_subtitle',
      items: [
        {
          titleKey: 'reports.hub.item.sales_summary',
          descKey: 'reports.hub.item.sales_summary_desc',
          icon: 'bar_chart',
          route: '/reports/sales-summary',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.sales_detail',
          descKey: 'reports.hub.item.sales_detail_desc',
          icon: 'receipt',
          route: '/reports/sales-detail',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.sales_by_customer',
          descKey: 'reports.hub.item.sales_by_customer_desc',
          icon: 'people',
          route: '/reports/sales-by-customer',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.sales_by_product',
          descKey: 'reports.hub.item.sales_by_product_desc',
          icon: 'sell',
          route: '/reports/sales-by-product',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.sales_by_category',
          descKey: 'reports.hub.item.sales_by_category_desc',
          icon: 'category',
          route: '/reports/sales-by-category',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.sales_by_salesperson',
          descKey: 'reports.hub.item.sales_by_salesperson_desc',
          icon: 'badge',
          route: '/reports/sales-by-salesperson',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.daily_sales',
          descKey: 'reports.hub.item.daily_sales_desc',
          icon: 'today',
          route: '/reports/daily-sales',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.profit_report',
          descKey: 'reports.hub.item.profit_report_desc',
          icon: 'trending_up',
          route: '/reports/profit-loss',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.outstanding_invoices',
          descKey: 'reports.hub.item.outstanding_invoices_desc',
          icon: 'request_quote',
          route: '/reports/customer-outstanding',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.customer_statements',
          descKey: 'reports.hub.item.customer_statements_desc',
          icon: 'article',
          route: '/reports/customer-statement',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.sales_return',
          descKey: 'reports.hub.item.sales_return_desc',
          icon: 'undo',
          route: '/reports/customer-return',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.payment_collections',
          descKey: 'reports.hub.item.payment_collections_desc',
          icon: 'payments',
          route: '/reports/payment-in-out',
          queryParams: { view: 'received', direction: 'IN' },
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.discount_report',
          descKey: 'reports.hub.item.discount_report_desc',
          icon: 'percent',
          route: '/reports/discount-report',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.tax_report',
          descKey: 'reports.hub.item.tax_report_desc',
          icon: 'receipt_long',
          route: '/reports/tax-vat-report',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.sales_trends',
          descKey: 'reports.hub.item.sales_trends_desc',
          icon: 'show_chart',
          route: '/reports/sales-trends',
          status: 'live',
        },
      ],
    },
    {
      titleKey: 'reports.hub.group.receivables',
      subtitleKey: 'reports.hub.group.receivables_subtitle',
      items: [
        {
          titleKey: 'reports.hub.item.customer_list',
          descKey: 'reports.hub.item.customer_list_desc',
          icon: 'people',
          route: '/customers',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.customer_sales',
          descKey: 'reports.hub.item.customer_sales_desc',
          icon: 'bar_chart',
          route: '/reports/customer-sales',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.outstanding_report',
          descKey: 'reports.hub.item.outstanding_report_desc',
          icon: 'request_quote',
          route: '/reports/customer-outstanding',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.customer_statement',
          descKey: 'reports.hub.item.customer_statement_desc',
          icon: 'article',
          route: '/reports/customer-statement',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.customer_payment_report',
          descKey: 'reports.hub.item.customer_payment_report_desc',
          icon: 'account_balance_wallet',
          route: '/reports/payment-in-out',
          queryParams: { view: 'received', direction: 'IN' },
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.aging_report',
          descKey: 'reports.hub.item.aging_report_desc',
          icon: 'schedule',
          route: '/reports/customer-aging',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.top_customers',
          descKey: 'reports.hub.item.top_customers_desc',
          icon: 'emoji_events',
          route: '/reports/top-customers',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.collection_report',
          descKey: 'reports.hub.item.collection_report_desc',
          icon: 'payments',
          route: '/reports/customer-collection',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.customer_activity',
          descKey: 'reports.hub.item.customer_activity_desc',
          icon: 'contacts',
          route: '/reports/customer-activity',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.customer_profitability',
          descKey: 'reports.hub.item.customer_profitability_desc',
          icon: 'trending_up',
          route: '/reports/customer-profitability',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.customer_credit_limit',
          descKey: 'reports.hub.item.customer_credit_limit_desc',
          icon: 'credit_score',
          route: '/reports/customer-credit-limit',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.customer_sales_trend',
          descKey: 'reports.hub.item.customer_sales_trend_desc',
          icon: 'show_chart',
          route: '/reports/customer-sales-trend',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.inactive_customers',
          descKey: 'reports.hub.item.inactive_customers_desc',
          icon: 'person_off',
          route: '/reports/inactive-customers',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.customer_geographic',
          descKey: 'reports.hub.item.customer_geographic_desc',
          icon: 'map',
          route: '/reports/customer-geographic',
          status: 'live',
        },
      ],
    },
    {
      titleKey: 'reports.hub.group.inventory',
      subtitleKey: 'reports.hub.group.inventory_subtitle',
      items: [
        {
          titleKey: 'reports.hub.item.stock_summary',
          descKey: 'reports.hub.item.stock_summary_desc',
          icon: 'inventory_2',
          route: '/reports/stock-summary',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.inventory_valuation',
          descKey: 'reports.hub.item.inventory_valuation_desc',
          icon: 'paid',
          route: '/reports/inventory-valuation',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.stock_movement',
          descKey: 'reports.hub.item.stock_movement_desc',
          icon: 'list_alt',
          route: '/reports/stock-movement',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.low_stock',
          descKey: 'reports.hub.item.low_stock_desc',
          icon: 'warning',
          route: '/reports/low-stock',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.out_of_stock',
          descKey: 'reports.hub.item.out_of_stock_desc',
          icon: 'block',
          route: '/reports/out-of-stock',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.fast_slow_moving',
          descKey: 'reports.hub.item.fast_slow_moving_desc',
          icon: 'trending_up',
          route: '/reports/fast-slow-moving',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.inventory_stock_count_variance',
          descKey: 'reports.hub.item.inventory_stock_count_variance_desc',
          icon: 'difference',
          route: '/reports/inventory-variance',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.warehouse_transfer',
          descKey: 'reports.hub.item.warehouse_transfer_desc',
          icon: 'sync_alt',
          route: '/reports/warehouse-transfer',
          status: 'live',
        },
      ],
    },
    {
      titleKey: 'reports.hub.group.audit_logs',
      subtitleKey: 'reports.hub.group.audit_logs_subtitle',
      items: [
        {
          titleKey: 'reports.hub.item.audit_trail',
          descKey: 'reports.hub.item.audit_trail_desc',
          icon: 'manage_search',
          route: '/reports/audit-trail',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.activity_logs',
          descKey: 'reports.hub.item.activity_logs_desc',
          icon: 'history',
          route: '/reports/activity-log',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.stock_adjustment_report',
          descKey: 'reports.hub.item.stock_adjustment_report_desc',
          icon: 'tune',
          route: '/reports/stock-adjustment-report',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.stock_count_variance',
          descKey: 'reports.hub.item.stock_count_variance_desc',
          icon: 'difference',
          route: '/reports/stock-count-variance',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.price_change_audit',
          descKey: 'reports.hub.item.price_change_audit_desc',
          icon: 'price_change',
          route: '/reports/price-change-audit',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.user_permission_change',
          descKey: 'reports.hub.item.user_permission_change_desc',
          icon: 'admin_panel_settings',
          route: '/reports/user-permission-change',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.deleted_transactions',
          descKey: 'reports.hub.item.deleted_transactions_desc',
          icon: 'delete',
          route: '/reports/deleted-transactions',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.login_history',
          descKey: 'reports.hub.item.login_history_desc',
          icon: 'login',
          route: '/reports/login-history',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.cash_adjustment',
          descKey: 'reports.hub.item.cash_adjustment_desc',
          icon: 'point_of_sale',
          route: '/reports/cash-adjustment',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.financial_adjustment',
          descKey: 'reports.hub.item.financial_adjustment_desc',
          icon: 'account_balance',
          route: '/reports/financial-adjustment',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.approval_history',
          descKey: 'reports.hub.item.approval_history_desc',
          icon: 'verified',
          route: '/reports/approval-history',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.device_session_log',
          descKey: 'reports.hub.item.device_session_log_desc',
          icon: 'devices',
          route: '/reports/device-session-log',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.api_integration_log',
          descKey: 'reports.hub.item.api_integration_log_desc',
          icon: 'sync_alt',
          route: '/reports/api-integration-log',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.error_logs',
          descKey: 'reports.hub.item.error_logs_desc',
          icon: 'error',
          route: '/reports/error-log',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.data_change_history',
          descKey: 'reports.hub.item.data_change_history_desc',
          icon: 'difference',
          route: '/reports/data-change-history',
          status: 'live',
        },
      ],
    },
    {
      titleKey: 'reports.hub.group.purchasing',
      subtitleKey: 'reports.hub.group.purchasing_subtitle',
      items: [
        {
          titleKey: 'reports.hub.item.purchase_summary',
          descKey: 'reports.hub.item.purchase_summary_desc',
          icon: 'shopping_cart',
          route: '/reports/purchase-summary',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.vendor_list',
          descKey: 'reports.hub.item.vendor_list_desc',
          icon: 'storefront',
          route: '/reports/vendor-list',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.purchases_by_vendor',
          descKey: 'reports.hub.item.purchases_by_vendor_desc',
          icon: 'shopping_cart',
          route: '/reports/purchases-by-vendor',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.outstanding_bills',
          descKey: 'reports.hub.item.outstanding_bills_desc',
          icon: 'request_quote',
          route: '/reports/vendor-outstanding',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.vendor_statement',
          descKey: 'reports.hub.item.vendor_statement_desc',
          icon: 'article',
          route: '/suppliers',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.vendor_payment_report',
          descKey: 'reports.hub.item.vendor_payment_report_desc',
          icon: 'account_balance_wallet',
          route: '/reports/payment-in-out',
          queryParams: { direction: 'OUT' },
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.vendor_aging',
          descKey: 'reports.hub.item.vendor_aging_desc',
          icon: 'schedule',
          route: '/reports/vendor-aging',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.purchase_return_report',
          descKey: 'reports.hub.item.purchase_return_report_desc',
          icon: 'undo',
          route: '/purchases/returns',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.top_vendors',
          descKey: 'reports.hub.item.top_vendors_desc',
          icon: 'emoji_events',
          route: '/reports/top-vendors',
          status: 'live',
        },
      ],
    },
    {
      titleKey: 'reports.hub.group.financial',
      subtitleKey: 'reports.hub.group.financial_subtitle',
      items: [
        {
          titleKey: 'reports.hub.item.payment_in_out',
          descKey: 'reports.hub.item.payment_in_out_desc',
          icon: 'account_balance_wallet',
          route: '/reports/payment-in-out',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.expense',
          descKey: 'reports.hub.item.expense_desc',
          icon: 'receipt_long',
          route: '/reports/expense',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.profit_loss',
          descKey: 'reports.hub.item.profit_loss_desc',
          icon: 'trending_up',
          route: '/reports/profit-loss',
          status: 'live',
        },
      ],
    },
    {
      titleKey: 'reports.hub.group.employees',
      subtitleKey: 'reports.hub.group.employees_subtitle',
      items: [
        {
          titleKey: 'reports.hub.item.employee_list',
          descKey: 'reports.hub.item.employee_list_desc',
          icon: 'badge',
          route: '/employees',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.employee_master',
          descKey: 'reports.hub.item.employee_master_desc',
          icon: 'badge',
          route: '/reports/employee-master',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.headcount',
          descKey: 'reports.hub.item.headcount_desc',
          icon: 'groups',
          route: '/reports/headcount',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.department_salary_cost',
          descKey: 'reports.hub.item.department_salary_cost_desc',
          icon: 'account_balance',
          route: '/reports/department-salary-cost',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.employee_loan',
          descKey: 'reports.hub.item.employee_loan_desc',
          icon: 'account_balance_wallet',
          route: '/reports/employee-loan',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.employee_expense_report',
          descKey: 'reports.hub.item.employee_expense_report_desc',
          icon: 'receipt_long',
          route: '/reports/employee-expense',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.employee_attendance',
          descKey: 'reports.hub.item.employee_attendance_desc',
          icon: 'event_available',
          route: '/reports/employee-attendance',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.employee_turnover',
          descKey: 'reports.hub.item.employee_turnover_desc',
          icon: 'sync_alt',
          route: '/reports/employee-turnover',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.late_early_leave',
          descKey: 'reports.hub.item.late_early_leave_desc',
          icon: 'schedule',
          route: '/reports/late-early-leave',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.leave_report',
          descKey: 'reports.hub.item.leave_report_desc',
          icon: 'event_note',
          route: '/reports/leave-report',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.payroll',
          descKey: 'reports.hub.item.payroll_desc',
          icon: 'payments',
          route: '/payroll',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.employee_expenses',
          descKey: 'reports.hub.item.employee_expenses_desc',
          icon: 'receipt_long',
          route: '/employee-expenses',
          status: 'live',
        },
        {
          titleKey: 'reports.hub.item.employee_advances',
          descKey: 'reports.hub.item.employee_advances_desc',
          icon: 'account_balance_wallet',
          route: '/employee-advances',
          status: 'live',
        },
      ],
    },
  ];

  t(key: string) {
    return this.i18n.t(key);
  }
}
