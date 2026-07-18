import { test, expect } from '@playwright/test';
import { apiGet, apiPost } from './helpers/api';
import { skipIfNoBackend } from './helpers/backend';

test.describe('Estimate/Quotation E2E', () => {

  test.beforeEach(async () => {
    await skipIfNoBackend();
  });

  test('Business scenario 1: Full lifecycle — create → send → accept → convert → pay', async ({ page }) => {
    const products = await apiGet<any>('/api/products?page=0&size=5&active=true&sellable=true');
    const list: any[] = products.content ?? products.data ?? products ?? [];
    test.skip(!list.length, 'Need at least one product');
    const p = list[0];

    // Open a shift first
    const stores = await apiGet<any[]>('/api/stores');
    const storeId = Array.isArray(stores) && stores.length > 0 ? stores[0].id : null;
    if (storeId) {
      try { await apiPost<any>('/api/shifts/open', { storeId, openingCash: 1000 }); } catch {}
    }
    
    const est = await apiPost<any>('/api/pos/sales/estimates', {
      lines: [{ productId: p.id, quantity: 3, unitPrice: 75 }],
      estimateExpiryDate: '2026-08-07', deliveryCharge: 10, taxRate: 0.1
    });
    expect(est.status).toBe('ESTIMATE');
    expect(est.isEstimate).toBe(true);
    console.log(`✅ Created estimate #${est.id} — $${est.grandTotal}`);

    const sent = await apiPost<any>(`/api/pos/sales/${est.id}/send-estimate`, {});
    expect(sent.status).toBe('ESTIMATE_SENT');
    console.log(`✅ Sent estimate #${est.id}`);

    const acc = await apiPost<any>(`/api/pos/sales/${est.id}/accept-estimate`, {});
    expect(acc.status).toBe('ESTIMATE_ACCEPTED');
    console.log(`✅ Accepted estimate #${est.id}`);

    const sale = await apiPost<any>(`/api/pos/sales/${est.id}/convert-from-estimate`, {});
    expect(sale.status).toBe('DRAFT');
    expect(sale.convertedFromEstimateId).toBe(est.id);
    console.log(`✅ Converted to sale #${sale.id}`);

    const v = await apiGet<any>(`/api/pos/sales/${est.id}`);
    expect(v.status).toBe('ESTIMATE_CONVERTED');

    const paid = await apiPost<any>(`/api/pos/sales/${sale.id}/pay`, {
      payments: [{ method: 'CASH', amount: sale.grandTotal }]
    });
    expect(paid.status).toBe('PAID');
    console.log(`✅ Sale #${sale.id} paid — $${paid.grandTotal}`);

    await page.goto('/estimates');
    await page.waitForTimeout(2000);
    await expect(page.locator('body')).toBeVisible();
    console.log('✅ Estimates page rendered');
  });

  test('Business scenario 2: Decline with reason, conversion blocked', async () => {
    const products = await apiGet<any>('/api/products?page=0&size=5&active=true&sellable=true');
    const list: any[] = products.content ?? products.data ?? products ?? [];
    test.skip(!list.length, 'Need at least one product');
    const p = list[0];

    const est = await apiPost<any>('/api/pos/sales/estimates', {
      lines: [{ productId: p.id, quantity: 10, unitPrice: 25 }],
      estimateExpiryDate: '2026-08-07', deliveryCharge: 15, taxRate: 0.1
    });
    expect(est.status).toBe('ESTIMATE');
    console.log(`✅ Created estimate #${est.id}`);

    await apiPost<any>(`/api/pos/sales/${est.id}/send-estimate`, {});
    console.log(`✅ Sent estimate #${est.id}`);

    const dec = await apiPost<any>(`/api/pos/sales/${est.id}/decline-estimate`, {
      reason: 'Budget not approved'
    });
    expect(dec.status).toBe('ESTIMATE_DECLINED');
    expect(dec.estimateDeclineReason).toBe('Budget not approved');
    console.log(`✅ Declined — "${dec.estimateDeclineReason}"`);

    try {
      await apiPost<any>(`/api/pos/sales/${est.id}/convert-from-estimate`, {});
      test.fail(true, 'Should not convert declined');
    } catch (e) {
      expect((e as Error).message).toContain('400');
      console.log('✅ Conversion correctly blocked');
    }
  });

  test('Business scenario 3: Estimates page renders', async ({ page }) => {
    await page.goto('/estimates');
    await page.waitForTimeout(3000);
    await expect(page.locator('body')).toBeVisible();
    console.log('✅ Estimates page loaded');
  });
});
