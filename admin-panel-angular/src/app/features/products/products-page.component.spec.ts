import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { provideRouter } from '@angular/router';
import { ProductsPageComponent } from './products-page.component';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';

describe('ProductsPageComponent', () => {
  let fixture: ComponentFixture<ProductsPageComponent>;
  let component: ProductsPageComponent;
  let api: jasmine.SpyObj<ApiService>;
  let toast: jasmine.SpyObj<ToastService>;

  beforeEach(async () => {
    localStorage.setItem('kaknnea_lang', 'en');
    api = jasmine.createSpyObj<ApiService>('ApiService', ['get', 'post', 'put', 'delete']);
    toast = jasmine.createSpyObj<ToastService>('ToastService', ['success', 'error']);

    api.get.and.callFake((url: string): any => {
      if (url === '/api/categories') {
        return of([{ id: 1, nameEn: 'Beverages', nameKm: 'ភេសជ្ជៈ' }]);
      }
      if (url === '/api/units') {
        return of([{ id: 1, code: 'EACH', name: 'Each', nameEn: 'Each', nameKm: 'ឯកតា', symbol: 'ea', baseUnitGroup: 'COUNT', baseUnit: true, conversionFactor: 1, active: true }]);
      }
      if (url === '/api/products/inventory-catalog') {
        return of([{ id: 10, nameEn: 'Coffee Bean', nameKm: 'គ្រាប់កាហ្វេ', stockUnitCode: 'EACH' }]);
      }
      if (url.startsWith('/api/products?')) {
        return of({
          content: [{
            id: 10,
            sku: 'SKU-1',
            barcode: 'BAR-1',
            nameEn: 'Coffee Bean',
            nameKm: 'គ្រាប់កាហ្វេ',
            active: true,
            sellable: false,
            purchasable: true,
            trackInventory: true,
            productType: 'INGREDIENT',
            stock: 7,
            lowStockThreshold: 3,
            categoryNameEn: 'Beverages',
            categoryNameKm: 'ភេសជ្ជៈ',
            saleUnitCode: 'EACH',
            purchaseUnitCode: 'EACH',
            stockUnitCode: 'EACH',
            images: [],
            bundleComponents: []
          }],
          totalPages: 1,
          totalElements: 1
        });
      }
      if (url === '/api/price-lists') {
        return of([]);
      }
      if (url.startsWith('/api/products/10/history')) {
        return of({ entries: [] });
      }
      return of([]) as any;
    });
    api.post.and.returnValue(of({}));
    api.put.and.returnValue(of({}));
    api.delete.and.returnValue(of({}));

    await TestBed.configureTestingModule({
      imports: [ProductsPageComponent],
      providers: [
        provideRouter([]),
        { provide: ApiService, useValue: api },
        { provide: ToastService, useValue: toast }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ProductsPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders catalog stats and loaded product rows', () => {
    component.loadProducts();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Products');
    expect(fixture.nativeElement.textContent).toContain('Total Products');
    expect(fixture.nativeElement.textContent).toContain('1 results');
    expect(fixture.nativeElement.textContent).toContain('In stock');
  });

  it('can switch to price lists workspace mode', () => {
    expect(component.workspaceMode()).toBe('CATALOG');
    component.workspaceMode.set('PRICE_LISTS');
    expect(component.workspaceMode()).toBe('PRICE_LISTS');
  });

  it('posts canonical price list payloads from the pricing workspace', () => {
    component.workspaceMode.set('PRICE_LISTS');
    component.priceListForm = {
      id: null,
      name: 'Happy Hour',
      currencyCode: 'khr',
      customerGroup: '',
      storeId: null,
      startsAt: '',
      endsAt: '',
      priority: 5,
      active: true,
      items: [{ productId: 10, price: 8.5 }]
    };

    component.savePriceList();

    expect(api.post).toHaveBeenCalledWith('/api/price-lists', jasmine.objectContaining({
      name: 'Happy Hour',
      currencyCode: 'KHR',
      items: [{ productId: 10, price: 8.5 }]
    }));
    expect(toast.success).toHaveBeenCalled();
  });

  it('can switch workspace modes', () => {
    expect(component.workspaceMode()).toBe('CATALOG');

    component.workspaceMode.set('PRICE_LISTS');
    expect(component.workspaceMode()).toBe('PRICE_LISTS');

    component.workspaceMode.set('CATALOG');
    expect(component.workspaceMode()).toBe('CATALOG');
  });

  it('shows a validation error when all provided price list items are invalid', () => {
    component.workspaceMode.set('PRICE_LISTS');
    component.priceListForm = {
      id: null,
      name: 'Invalid list',
      currencyCode: 'khr',
      customerGroup: '',
      storeId: null,
      startsAt: '',
      endsAt: '',
      priority: 0,
      active: true,
      items: [{ productId: null, price: 0 }]
    };

    component.savePriceList();

    expect(toast.error).toHaveBeenCalledWith('Add at least one valid price list item');
    expect(api.post).not.toHaveBeenCalledWith('/api/price-lists', jasmine.anything());
  });

  it('surfaces API errors when loading products fails', () => {
    api.get.and.callFake((url: string): any => {
      if (url.startsWith('/api/products?')) {
        return throwError(() => ({ error: { message: 'Products unavailable' } }));
      }
      return of([]);
    });

    component.loadProducts();

    expect(toast.error).toHaveBeenCalledWith('Products unavailable');
  });

  it('validates stock adjustment quantity before submitting', () => {
    component.stockAdjustmentProduct.set({
      id: 10,
      sku: 'SKU-1',
      barcode: 'BAR-1',
      nameEn: 'Coffee Bean',
      nameKm: 'គ្រាប់កាហ្វេ',
      price: 10,
      active: true,
      trackInventory: true
    } as any);
    component.stockAdjustmentQuantity.set(0);
    component.stockAdjustmentReason.set('Manual adjustment');

    component.submitStockAdjustment();

    expect(toast.error).toHaveBeenCalledWith('Enter a non-zero quantity');
    expect(api.post).not.toHaveBeenCalledWith('/api/inventory/stocks/adjust', jasmine.anything());
  });

  it('submits stock adjustment payload from modal state', () => {
    component.stockAdjustmentProduct.set({
      id: 10,
      sku: 'SKU-1',
      barcode: 'BAR-1',
      nameEn: 'Coffee Bean',
      nameKm: 'គ្រាប់កាហ្វេ',
      price: 10,
      active: true,
      trackInventory: true
    } as any);
    component.stockAdjustmentQuantity.set(3);
    component.stockAdjustmentReason.set('Count correction');

    component.submitStockAdjustment();

    expect(api.post).toHaveBeenCalledWith('/api/inventory/stocks/adjust', {
      productId: 10,
      quantity: 3,
      reason: 'Count correction'
    });
    expect(toast.success).toHaveBeenCalledWith('Stock updated');
  });

  it('validates conversion execution quantity before submit', () => {
    component.conversionExecutionRule.set({
      id: 55,
      sourceProductId: 10,
      targetProductId: 11,
      sourceUnitId: 1,
      targetUnitId: 1,
      ratio: 1,
      conversionType: 'PACK_BREAK',
      active: true
    });
    component.conversionExecutionQuantity.set(0);
    component.conversionExecutionReason.set('pack break');

    component.submitConversionExecution();

    expect(toast.error).toHaveBeenCalledWith('Enter a valid quantity');
    expect(api.post).not.toHaveBeenCalledWith('/api/product-conversions/execute', jasmine.anything());
  });

  it('submits conversion execution payload and refreshes list', () => {
    component.conversionExecutionRule.set({
      id: 55,
      sourceProductId: 10,
      targetProductId: 11,
      sourceUnitId: 1,
      targetUnitId: 1,
      ratio: 1,
      conversionType: 'PACK_BREAK',
      active: true
    });
    component.conversionExecutionQuantity.set(2);
    component.conversionExecutionReason.set('pack break run');
    spyOn(component, 'loadProducts');

    component.submitConversionExecution();

    expect(api.post).toHaveBeenCalledWith('/api/product-conversions/execute', {
      conversionId: 55,
      sourceQuantity: 2,
      reason: 'pack break run'
    });
    expect(component.loadProducts).toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledWith('Conversion executed');
  });

  it('resets stock adjustment modal state when closed', () => {
    component.stockAdjustmentProduct.set({
      id: 10,
      sku: 'SKU-1',
      barcode: 'BAR-1',
      nameEn: 'Coffee Bean',
      nameKm: 'គ្រាប់កាហ្វេ',
      price: 10,
      active: true,
      trackInventory: true
    } as any);
    component.stockAdjustmentQuantity.set(5);
    component.stockAdjustmentReason.set('Cycle count');
    component.showStockAdjustment.set(true);

    component.closeStockAdjustmentModal();

    expect(component.showStockAdjustment()).toBeFalse();
    expect(component.stockAdjustmentProduct()).toBeNull();
    expect(component.stockAdjustmentQuantity()).toBe(0);
    expect(component.stockAdjustmentReason()).toBe('Manual adjustment');
  });

  it('resets conversion execution modal state when closed', () => {
    component.conversionExecutionRule.set({
      id: 55,
      sourceProductId: 10,
      targetProductId: 11,
      sourceUnitId: 1,
      targetUnitId: 1,
      ratio: 1,
      conversionType: 'PACK_BREAK',
      active: true
    });
    component.conversionExecutionQuantity.set(4);
    component.conversionExecutionReason.set('pack break run');
    component.showConversionExecution.set(true);

    component.closeConversionExecutionModal();

    expect(component.showConversionExecution()).toBeFalse();
    expect(component.conversionExecutionRule()).toBeNull();
    expect(component.conversionExecutionQuantity()).toBe(1);
    expect(component.conversionExecutionReason()).toBe('');
  });

  it('surfaces API error when stock adjustment request fails', () => {
    api.post.and.callFake((url: string): any => {
      if (url === '/api/inventory/stocks/adjust') {
        return throwError(() => ({ error: { message: 'Adjustment denied' } }));
      }
      return of({});
    });
    component.stockAdjustmentProduct.set({
      id: 10,
      sku: 'SKU-1',
      barcode: 'BAR-1',
      nameEn: 'Coffee Bean',
      nameKm: 'គ្រាប់កាហ្វេ',
      price: 10,
      active: true,
      trackInventory: true
    } as any);
    component.stockAdjustmentQuantity.set(2);
    component.stockAdjustmentReason.set('Manual adjustment');

    component.submitStockAdjustment();

    expect(toast.error).toHaveBeenCalledWith('Adjustment denied');
  });

  it('surfaces API error when conversion execution request fails', () => {
    api.post.and.callFake((url: string): any => {
      if (url === '/api/product-conversions/execute') {
        return throwError(() => ({ error: { message: 'Conversion blocked' } }));
      }
      return of({});
    });
    component.conversionExecutionRule.set({
      id: 55,
      sourceProductId: 10,
      targetProductId: 11,
      sourceUnitId: 1,
      targetUnitId: 1,
      ratio: 1,
      conversionType: 'PACK_BREAK',
      active: true
    });
    component.conversionExecutionQuantity.set(2);
    component.conversionExecutionReason.set('pack break run');

    component.submitConversionExecution();

    expect(toast.error).toHaveBeenCalledWith('Conversion blocked');
  });

  it('closes stock adjustment modal after successful submit', () => {
    component.stockAdjustmentProduct.set({
      id: 10,
      sku: 'SKU-1',
      barcode: 'BAR-1',
      nameEn: 'Coffee Bean',
      nameKm: 'គ្រាប់កាហ្វេ',
      price: 10,
      active: true,
      trackInventory: true
    } as any);
    component.stockAdjustmentQuantity.set(2);
    component.stockAdjustmentReason.set('Manual adjustment');
    component.showStockAdjustment.set(true);

    component.submitStockAdjustment();

    expect(component.showStockAdjustment()).toBeFalse();
    expect(component.stockAdjustmentProduct()).toBeNull();
  });

  it('closes conversion execution modal after successful submit', () => {
    component.conversionExecutionRule.set({
      id: 55,
      sourceProductId: 10,
      targetProductId: 11,
      sourceUnitId: 1,
      targetUnitId: 1,
      ratio: 1,
      conversionType: 'PACK_BREAK',
      active: true
    });
    component.conversionExecutionQuantity.set(2);
    component.conversionExecutionReason.set('pack break run');
    component.showConversionExecution.set(true);

    component.submitConversionExecution();

    expect(component.showConversionExecution()).toBeFalse();
    expect(component.conversionExecutionRule()).toBeNull();
  });

  it('rejects blank stock adjustment quantity input', () => {
    component.stockAdjustmentProduct.set({
      id: 10,
      sku: 'SKU-1',
      barcode: 'BAR-1',
      nameEn: 'Coffee Bean',
      nameKm: 'គ្រាប់កាហ្វេ',
      price: 10,
      active: true,
      trackInventory: true
    } as any);
    component.stockAdjustmentQuantity.set('' as any);

    component.submitStockAdjustment();

    expect(toast.error).toHaveBeenCalledWith('Enter a non-zero quantity');
  });

  it('rejects NaN conversion quantity input', () => {
    component.conversionExecutionRule.set({
      id: 55,
      sourceProductId: 10,
      targetProductId: 11,
      sourceUnitId: 1,
      targetUnitId: 1,
      ratio: 1,
      conversionType: 'PACK_BREAK',
      active: true
    });
    component.conversionExecutionQuantity.set(Number.NaN as any);

    component.submitConversionExecution();

    expect(toast.error).toHaveBeenCalledWith('Enter a valid quantity');
  });

  it('validates conversion form fields before saving conversion rule', () => {
    component.form.set({ ...component.form(), id: 10 });
    component.conversionForm = {
      id: null,
      targetProductId: null,
      sourceUnitId: 1,
      targetUnitId: 1,
      ratio: 0,
      conversionType: 'PACK_BREAK'
    };

    component.saveConversion();

    expect(toast.error).toHaveBeenCalledWith('Please complete target product, units, and ratio');
    expect(api.post).not.toHaveBeenCalledWith('/api/product-conversions', jasmine.anything());
  });

  it('saves conversion rule and refreshes conversion list', () => {
    component.form.set({ ...component.form(), id: 10 });
    component.conversionForm = {
      id: null,
      targetProductId: 11,
      sourceUnitId: 1,
      targetUnitId: 1,
      ratio: 2,
      conversionType: 'PACK_BREAK'
    };
    spyOn(component, 'loadConversions');

    component.saveConversion();

    expect(api.post).toHaveBeenCalledWith('/api/product-conversions', jasmine.objectContaining({
      sourceProductId: 10,
      targetProductId: 11,
      ratio: 2,
      conversionType: 'PACK_BREAK',
      active: true
    }));
    expect(component.loadConversions).toHaveBeenCalledWith(10);
    expect(toast.success).toHaveBeenCalledWith('Conversion rule saved');
  });

  it('surfaces conversion save API error', () => {
    api.post.and.callFake((url: string): any => {
      if (url === '/api/product-conversions') {
        return throwError(() => ({ error: { message: 'Rule rejected' } }));
      }
      return of({});
    });
    component.form.set({ ...component.form(), id: 10 });
    component.conversionForm = {
      id: null,
      targetProductId: 11,
      sourceUnitId: 1,
      targetUnitId: 1,
      ratio: 2,
      conversionType: 'PACK_BREAK'
    };

    component.saveConversion();

    expect(toast.error).toHaveBeenCalledWith('Rule rejected');
  });

  it('validates price list name before submit', () => {
    component.workspaceMode.set('PRICE_LISTS');
    component.priceListForm = {
      id: null,
      name: '   ',
      currencyCode: 'khr',
      customerGroup: '',
      storeId: null,
      startsAt: '',
      endsAt: '',
      priority: 0,
      active: true,
      items: []
    };

    component.savePriceList();

    expect(toast.error).toHaveBeenCalledWith('Price list name is required');
    expect(api.post).not.toHaveBeenCalledWith('/api/price-lists', jasmine.anything());
  });

  it('resets and reloads lists after successful price list save', () => {
    component.workspaceMode.set('PRICE_LISTS');
    component.priceListForm = {
      id: null,
      name: 'Weekend',
      currencyCode: 'khr',
      customerGroup: '',
      storeId: null,
      startsAt: '',
      endsAt: '',
      priority: 1,
      active: true,
      items: [{ productId: 10, price: 12 }]
    };
    spyOn(component, 'resetPriceListForm');
    spyOn(component, 'loadPriceLists');
    spyOn(component, 'loadProducts');

    component.savePriceList();

    expect(toast.success).toHaveBeenCalledWith('Price list created');
    expect(component.resetPriceListForm).toHaveBeenCalled();
    expect(component.loadPriceLists).toHaveBeenCalled();
    expect(component.loadProducts).toHaveBeenCalled();
  });

  it('surfaces price list save API error', () => {
    api.post.and.callFake((url: string): any => {
      if (url === '/api/price-lists') {
        return throwError(() => ({ error: { message: 'Price list rejected' } }));
      }
      return of({});
    });
    component.workspaceMode.set('PRICE_LISTS');
    component.priceListForm = {
      id: null,
      name: 'Weekend',
      currencyCode: 'khr',
      customerGroup: '',
      storeId: null,
      startsAt: '',
      endsAt: '',
      priority: 1,
      active: true,
      items: [{ productId: 10, price: 12 }]
    };

    component.savePriceList();

    expect(toast.error).toHaveBeenCalledWith('Price list rejected');
  });

  it('validates required fields before product save', () => {
    component.form.set({
      ...component.form(),
      sku: ' ',
      barcode: ' ',
      nameEn: ' ',
      nameKm: ' ',
      categoryId: null
    });

    component.save();

    expect(toast.error).toHaveBeenCalledWith('Please fill in SKU, barcode, and both names');
    expect(api.post).not.toHaveBeenCalledWith('/api/products', jasmine.anything());
  });

  it('validates category requirement before product save', () => {
    component.form.set({
      ...component.form(),
      sku: 'SKU-NEW',
      barcode: 'BAR-NEW',
      nameEn: 'New Product',
      nameKm: 'ទំនិញថ្មី',
      categoryId: null
    });

    component.save();

    expect(toast.error).toHaveBeenCalledWith('Please select a category');
  });

  it('posts normalized payload when creating a product', () => {
    component.form.set({
      ...component.form(),
      id: null,
      sku: ' SKU-NEW ',
      barcode: ' BAR-NEW ',
      nameEn: ' New Product ',
      nameKm: ' ទំនិញថ្មី ',
      categoryId: 1,
      price: 15,
      cost: 8,
      sellable: true,
      purchasable: true,
      trackInventory: true,
      saleUnitId: 1,
      purchaseUnitId: 1,
      stockUnitId: 1,
      lowStockThreshold: 4,
      imageUrl: ' https://example.com/p.png ',
      images: [{ url: ' https://example.com/p2.png ', primary: true }],
      bundleComponents: [{ componentProductId: 10, componentQuantity: 2 }]
    });
    spyOn(component, 'loadProducts');
    spyOn(component, 'loadInventoryProducts');
    spyOn(component, 'loadPriceLists');

    component.save();

    expect(api.post).toHaveBeenCalledWith('/api/products', jasmine.objectContaining({
      sku: 'SKU-NEW',
      barcode: 'BAR-NEW',
      nameEn: 'New Product',
      nameKm: 'ទំនិញថ្មី',
      categoryId: 1,
      price: 15,
      cost: 8,
      imageUrl: 'https://example.com/p.png',
      images: [{ url: 'https://example.com/p2.png', primary: true }],
      bundleComponents: [{ componentProductId: 10, componentQuantity: 2 }]
    }));
    expect(toast.success).toHaveBeenCalledWith('Product created');
    expect(component.loadProducts).toHaveBeenCalled();
    expect(component.loadInventoryProducts).toHaveBeenCalled();
    expect(component.loadPriceLists).toHaveBeenCalled();
  });

  it('archives active products through archive endpoint', () => {
    component.archive({
      id: 10,
      sku: 'SKU-1',
      barcode: 'BAR-1',
      nameEn: 'Coffee Bean',
      nameKm: 'គ្រាប់កាហ្វេ',
      price: 10,
      active: true
    } as any);

    expect(api.post).toHaveBeenCalledWith('/api/products/10/archive', {});
    expect(toast.success).toHaveBeenCalledWith('Product archived');
  });

  it('restores inactive products through update endpoint', () => {
    component.archive({
      id: 10,
      sku: 'SKU-1',
      barcode: 'BAR-1',
      nameEn: 'Coffee Bean',
      nameKm: 'គ្រាប់កាហ្វេ',
      price: 10,
      active: false
    } as any);

    expect(api.put).toHaveBeenCalledWith('/api/products/10', jasmine.objectContaining({ active: true }));
    expect(toast.success).toHaveBeenCalledWith('Product restored');
  });

  it('surfaces archive API error message', () => {
    api.post.and.callFake((url: string): any => {
      if (url === '/api/products/10/archive') {
        return throwError(() => ({ error: { message: 'Archive failed' } }));
      }
      return of({});
    });

    component.archive({
      id: 10,
      sku: 'SKU-1',
      barcode: 'BAR-1',
      nameEn: 'Coffee Bean',
      nameKm: 'គ្រាប់កាហ្វេ',
      price: 10,
      active: true
    } as any);

    expect(toast.error).toHaveBeenCalledWith('Archive failed');
  });
});
