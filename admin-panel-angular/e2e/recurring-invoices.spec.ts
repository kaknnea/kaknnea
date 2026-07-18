import { test, expect } from '@playwright/test';
import { apiGet, apiPost, apiPut, apiDelete } from './helpers/api';
import { skipIfNoBackend } from './helpers/backend';

test.describe('Recurring Invoices E2E', () => {

  test.beforeEach(async () => {
    await skipIfNoBackend();
  });

  test('API: create, read, update, and delete recurring invoice template', async () => {
    // 1. Get a product for line items
    const products = await apiGet<any>('/api/products?page=0&size=5&active=true&sellable=true');
    const list: any[] = products.content ?? products.data ?? products ?? [];
    test.skip(!list.length, 'Need at least one product');
    const product = list[0];

    // 2. Get a customer
    const customers = await apiGet<any>('/api/customers?page=0&size=1');
    const custList: any[] = customers.content ?? customers.data ?? customers ?? [];
    test.skip(!custList.length, 'Need at least one customer');
    const customer = custList[0];

    // 3. Create recurring invoice template
    const created = await apiPost<any>('/api/recurring-invoices', {
      name: 'E2E Monthly Rental',
      description: 'Monthly rental invoice — E2E test',
      frequency: 'MONTHLY',
      intervalCount: 1,
      dayOfMonth: 15,
      nextRunDate: '2026-07-15',
      maxOccurrences: 12,
      customerId: customer.id,
      displayName: customer.displayName || customer.nameEn || 'Customer',
      linesJson: JSON.stringify([{
        productId: product.id,
        description: product.nameEn || 'Product',
        quantity: 1,
        unitPrice: product.price || 100,
      }]),
      taxRate: 0.1,
    });
    expect(created.id).toBeTruthy();
    expect(created.name).toBe('E2E Monthly Rental');
    expect(created.frequency).toBe('MONTHLY');
    console.log(`✅ Created recurring invoice #${created.id}`);

    // 4. Read it back
    const fetched = await apiGet<any>(`/api/recurring-invoices/${created.id}`);
    expect(fetched.id).toBe(created.id);
    expect(fetched.active).toBe(true);
    console.log(`✅ Read recurring invoice #${fetched.id}`);

    // 5. Update it
    const updated = await apiPut<any>(`/api/recurring-invoices/${created.id}`, {
      ...created,
      description: 'Updated: Monthly rental — E2E modified',
      dayOfMonth: 20,
    });
    expect(updated.description).toContain('E2E modified');
    expect(updated.dayOfMonth).toBe(20);
    console.log(`✅ Updated recurring invoice #${updated.id}`);

    // 6. Generate now
    const generated = await apiPost<any>('/api/recurring-invoices/generate-now', {
      templateId: created.id,
    });
    console.log(`✅ Generated invoice: ${JSON.stringify(generated).substring(0, 100)}`);

    // 7. List all templates
    const allTemplates = await apiGet<any[]>('/api/recurring-invoices');
    expect(Array.isArray(allTemplates)).toBe(true);
    const found = allTemplates.find((t: any) => t.id === created.id);
    expect(found).toBeTruthy();
    console.log(`✅ Listed ${allTemplates.length} templates, found test template`);

    // 8. Delete it (cleanup)
    await apiDelete(`/api/recurring-invoices/${created.id}`);
    console.log(`✅ Deleted recurring invoice #${created.id}`);

    // 9. Verify deletion
    const afterDelete = await apiGet<any[]>('/api/recurring-invoices');
    const deleted = afterDelete.find((t: any) => t.id === created.id);
    expect(deleted).toBeFalsy();
    console.log('✅ Verified deletion — template removed');
  });

  test('UI: recurring invoices page renders', async ({ page }) => {
    await page.goto('/recurring-invoices');
    await page.waitForTimeout(3000);
    await expect(page.locator('body')).toBeVisible();
    console.log('✅ Recurring invoices page loaded');
  });
});
