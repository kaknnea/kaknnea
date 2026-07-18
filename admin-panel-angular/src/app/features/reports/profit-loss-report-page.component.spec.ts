import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { I18nService } from '../../core/services/i18n.service';
import { ProfitLossReportPageComponent } from './profit-loss-report-page.component';

class MockApiService {
  get(url: string) {
    if (url.startsWith('/api/reports/profit-loss')) {
      return of({
        daily: [
          { date: '2026-04-01', invoiceCount: 2, salesAmount: 250, expenseAmount: 40, profitAmount: 210 }
        ],
        invoices: [
          {
            saleId: 101,
            invoiceNumber: 'INV-101',
            invoiceDate: '2026-04-01',
            customerName: 'Walk-in',
            status: 'PAID',
            paymentMethod: 'CASH',
            grossAmount: 240,
            discountAmount: 10,
            taxAmount: 20,
            netAmount: 250,
            paidAmount: 250,
            balance: 0
          }
        ],
        expenses: [
          {
            expenseId: 9,
            expenseDate: '2026-04-01',
            expenseNumber: 'EXP-9',
            categoryNameEn: 'Utilities',
            categoryNameKm: 'Utilities',
            description: 'Electricity',
            paymentMethod: 'CASH',
            reference: 'APR',
            amount: 40
          }
        ],
        totals: {
          invoiceCount: 1,
          totalGrossSales: 240,
          totalDiscount: 10,
          totalTax: 20,
          totalNetSales: 250,
          totalPaidAmount: 250,
          totalBalance: 0,
          totalExpenses: 40,
          netProfit: 210
        }
      });
    }
    if (url === '/api/settings/currencies?page=0&size=50&active=true') {
      return of({
        content: [{ id: 1, code: 'USD', symbol: '$', defaultCurrency: true, active: true }]
      });
    }
    return of(null);
  }
}

class MockI18nService {
  lang = () => 'en';
  t(key: string) {
    const dict: Record<string, string> = {
      'common.search': 'Search',
      'common.export_excel': 'Export Excel',
      'common.print': 'Print',
      'common.date_from': 'Date From',
      'common.date_to': 'Date To',
      'common.date': 'Date',
      'common.customer': 'Customer',
      'common.amount': 'Amount',
      'common.loading': 'Loading...',
      'common.balance': 'Balance',
      'reports.profit_loss.label': 'Profit & Loss',
      'reports.profit_loss.title': 'Profit and Loss Report',
      'reports.profit_loss.subtitle': 'Review sales by invoice, expense entries, and net profit between two dates.',
      'reports.profit_loss.helper': 'Helper',
      'reports.profit_loss.invoices': 'Invoices',
      'reports.profit_loss.invoice_hint': 'Invoice hint',
      'reports.profit_loss.sales_total': 'Sales Total',
      'reports.profit_loss.net': 'Net',
      'reports.profit_loss.expenses_total': 'Expenses Total',
      'reports.profit_loss.approved_expense_entries': 'approved expense entries',
      'reports.profit_loss.net_profit': 'Net Profit',
      'reports.profit_loss.net_profit_hint': 'Net profit hint',
      'reports.profit_loss.paid_collection': 'Paid Collection',
      'reports.profit_loss.paid_collection_hint': 'Paid collection hint',
      'reports.profit_loss.unpaid_balance': 'Unpaid Balance',
      'reports.profit_loss.unpaid_balance_hint': 'Unpaid balance hint',
      'reports.profit_loss.sales_by_invoice': 'Sales by Invoice',
      'reports.profit_loss.sales_by_invoice_hint': 'Sales by invoice hint',
      'reports.profit_loss.invoice': 'Invoice',
      'reports.profit_loss.total': 'Total',
      'reports.profit_loss.paid': 'Paid',
      'reports.profit_loss.expense_entries': 'Expense Entries'
    };
    return dict[key] || key;
  }
}

describe('ProfitLossReportPageComponent', () => {
  let fixture: ComponentFixture<ProfitLossReportPageComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProfitLossReportPageComponent],
      providers: [
        { provide: ApiService, useClass: MockApiService },
        { provide: I18nService, useClass: MockI18nService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ProfitLossReportPageComponent);
    fixture.detectChanges();
  });

  it('renders the profit and loss summary cards', () => {
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Profit and Loss Report');
    expect(text).toContain('Sales Total');
    expect(text).toContain('Expenses Total');
    expect(text).toContain('Paid Collection');
    expect(text).toContain('Unpaid Balance');
    expect(text).toContain('$ 250.00');
    expect(text).toContain('$ 40.00');
    expect(text).toContain('$ 210.00');
  });

  it('renders invoice and expense rows from the report response', () => {
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('INV-101');
    expect(text).toContain('Walk-in');
    expect(text).toContain('EXP-9');
    expect(text).toContain('Electricity');
  });
});
