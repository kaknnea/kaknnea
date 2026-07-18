import { test, expect } from '@playwright/test';
import { apiGet, apiPost, createTestCustomer } from './helpers/api';
import { skipIfNoBackend } from './helpers/backend';

function doc(prefix: 'INV' | 'SR', id: number) {
  return `${prefix}-${String(id).padStart(5, '0')}`;
}

async function getSellableProduct() {
  const catalog = await apiGet<any[]>('/api/products/pos-catalog');
  return (catalog || []).find(product =>
    product?.sellable !== false &&
    product?.outOfStock !== true &&
    Number(product?.resolvedPrice ?? product?.price ?? 0) > 0 &&
    Number(product?.availableSaleQty ?? product?.stock ?? 0) >= 2
  );
}

async function createSale(customerId: number, product: any, paymentTerms: string, clientRef: string) {
  const unitPrice = Number(product.resolvedPrice ?? product.price);
  return apiPost<any>('/api/pos/sales', {
    customerId,
    terminalId: 'POS-1',
    paymentTerms,
    clientRef,
    lines: [{
      productId: product.id,
      quantity: 1,
      unitPrice,
      lineDiscount: 0,
      note: product.nameEn ?? product.nameKm ?? 'E2E item',
    }],
  });
}

test.describe('Customer transaction integration', () => {
  test.beforeEach(async () => {
    await skipIfNoBackend();
  });

  test('separates sale receipt, invoice, open balance, and repayment end to end', async ({ page }) => {
    const product = await getSellableProduct();
    test.skip(!product, 'No in-stock sellable product with price is available for transaction integration test.');

    const customer = await createTestCustomer({ nameEn: `E2E Transaction Customer ${Date.now()}` });
    const suffix = `${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    const receiptDraft = await createSale(customer.id, product, 'CASH', `e2e-receipt-${suffix}`);
    const receiptTotal = Number(receiptDraft.grandTotal ?? receiptDraft.totalAmount ?? product.resolvedPrice ?? product.price);
    const paidReceipt = await apiPost<any>(`/api/pos/sales/${receiptDraft.id}/pay`, {
      payments: [{ method: 'CASH', amount: receiptTotal }],
    });

    const invoiceDraft = await createSale(customer.id, product, 'NET_30', `e2e-invoice-${suffix}`);
    const openInvoice = await apiPost<any>(`/api/pos/sales/${invoiceDraft.id}/confirm`, {});
    const invoiceTotal = Number(openInvoice.grandTotal ?? invoiceDraft.grandTotal);
    const repaymentAmount = Math.max(1, Math.floor(invoiceTotal / 2));
    const repaidInvoice = await apiPost<any>(`/api/pos/sales/${openInvoice.id}/repayments`, {
      amount: repaymentAmount,
      method: 'CASH',
      notes: 'E2E partial repayment',
    });

    expect(paidReceipt.status).toBe('PAID');
    expect(openInvoice.status).toBe('CREDIT');
    expect(repaidInvoice.status).toBe('CREDIT');
    expect(Number(repaidInvoice.paidAmount)).toBe(repaymentAmount);

    const history = await apiGet<any[]>(`/api/customers/${customer.id}/history`);
    const receiptHistory = history.find(row => Number(row.saleId) === Number(paidReceipt.id));
    const invoiceHistory = history.find(row => Number(row.saleId) === Number(openInvoice.id));
    expect(receiptHistory?.documentType).toBe('SALE_RECEIPT');
    expect(receiptHistory?.documentNumber).toBe(doc('SR', paidReceipt.id));
    expect(invoiceHistory?.documentType).toBe('INVOICE');
    expect(invoiceHistory?.documentNumber).toBe(doc('INV', openInvoice.id));

    const payments = await apiGet<any>(`/api/payments/customer/${customer.id}`);
    expect(payments.payments.map((payment: any) => Number(payment.amount))).toEqual(
      expect.arrayContaining([receiptTotal, repaymentAmount])
    );

    const ledger = await apiGet<any>(`/api/customers/${customer.id}/credit-ledger`);
    expect(ledger.entries.some((entry: any) => entry.entryType === 'CREDIT_SALE' && Number(entry.saleId) === Number(openInvoice.id))).toBe(true);
    expect(ledger.entries.some((entry: any) => entry.entryType === 'COLLECTION' && Number(entry.saleId) === Number(openInvoice.id))).toBe(true);

    await page.goto(`/customers/${customer.id}`);
    await expect(page.locator('.customer-tab-shell')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('.customer-tab-shell')).toContainText('Sales Receipts');
    await expect(page.locator('.customer-tab-shell')).toContainText('Invoices');
    await expect(page.locator('.customer-tab-shell')).toContainText('Open Balance');
    await expect(page.locator('.customer-tab-shell')).toContainText('Payments');

    await page.locator('button.customer-tab-button').filter({ hasText: 'Sales Receipts' }).click();
    await expect(page.locator('section').filter({ hasText: 'Paid sales where cash came in' })).toContainText(doc('SR', paidReceipt.id));

    await page.locator('button.customer-tab-button').filter({ hasText: 'Invoices' }).click();
    const invoiceSection = page.locator('section').filter({ hasText: 'Bills the customer needs to pay' });
    await expect(invoiceSection).toContainText(doc('INV', openInvoice.id));
    await expect(invoiceSection).toContainText('Options');
    await invoiceSection.getByRole('button', { name: 'Options' }).first().click();
    await expect(invoiceSection.getByRole('button', { name: /Collect/i })).toBeVisible();
    await page.mouse.click(10, 10);

    await page.locator('button.customer-tab-button').filter({ hasText: 'Open Balance' }).click();
    await expect(page.locator('section').filter({ hasText: 'What this customer still owes today' })).toContainText(doc('INV', openInvoice.id));

    await page.locator('button.customer-tab-button').filter({ hasText: 'Payments' }).click();
    const paymentsSection = page.locator('section.pos-section').filter({ hasText: 'Business rule:' });
    await expect(paymentsSection).toContainText('Sale receipt');
    await expect(paymentsSection).toContainText(doc('SR', paidReceipt.id));
    await expect(paymentsSection).toContainText('Invoice payment');
    await expect(paymentsSection).toContainText(doc('INV', openInvoice.id));
  });
});
