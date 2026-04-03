import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { NgClass, NgFor, NgIf } from '@angular/common';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { authSignal } from '../../core/auth/auth.store';
import { Category, Product } from '../../pos/models/product.model';





export class ProductsPageComponent {
  private route = inject(ActivatedRoute);
  private api = inject(ApiService);
  private toast = inject(ToastService);
  authSignal = authSignal;

  private emptyForm() {
    return {
      id: null as number | null,
      sku: '',
      barcode: '',
      nameEn: '',
      nameKm: '',
      cost: 0,
      price: 0,
      active: true,
      sellable: true,
      purchasable: false,
      trackInventory: true,
      productType: 'SALE_ITEM',
      lowStockThreshold: 5,
      categoryId: null as number | null,
      imageUrl: '',
      images: [] as { url: string; primary: boolean }[]
    };
  }

  products = signal<Product[]>([]);
  categories = signal<Category[]>([]);
  loading = signal(false);
  query = '';
  categoryFilter: number | null = null;
  statusFilter: 'ALL' | 'ACTIVE' | 'INACTIVE' = 'ALL';
  page = signal(0);
  totalPages = signal(0);
  totalElements = signal(0);
  size = 20;

  form = signal(this.emptyForm());
  isEditing = computed(() => !!this.form().id);
  filteredProducts = computed(() => {
    const status = this.statusFilter;
    if (status === 'ALL') return this.products();
    return this.products().filter(p => (status === 'ACTIVE' ? p.active : !p.active));
  });
  showFormModal = signal(false);
  showQuickCategory = signal(false);
  quickCategoryKm = signal('');
  quickCategoryEn = signal('');

  canManageCategory = computed(() => {
    const perms = this.authSignal().user?.permissions || [];
    return perms.includes('CATEGORY_MANAGE') || perms.includes('PERM_CATEGORY_MANAGE');
  });

  constructor() {
    this.loadCategories();
    this.loadProducts();
    // Listen for productId in query params for deep-link edit
    this.route.queryParams.subscribe(params => {
      const productId = params['editProductId'];
      if (productId) {
        this.loadProductById(productId);
      }
    });
  }

  loadProductById(productId: number) {
    this.loading.set(true);
    this.api.get<Product>(`/api/products/${productId}`).subscribe({
      next: (product) => {
        this.edit(product);
        this.showFormModal.set(true);
      },
      error: (err) => {
        this.toast.error(err.error?.message || 'Failed to load product');
      },
      complete: () => this.loading.set(false)
    });
  }

  openEditModal(product: Product) {
    // Optionally update the URL for deep-linking
    window.history.replaceState({}, '', `?editProductId=${product.id}`);
    this.edit(product);
    this.showFormModal.set(true);
  }

  closeFormModal() {
    this.showFormModal.set(false);
    // Remove editProductId from URL
    const url = new URL(window.location.href);
    url.searchParams.delete('editProductId');
    window.history.replaceState({}, '', url.pathname + url.search);
  }

  loadCategories() {
    this.api.get<Category[]>('/api/categories').subscribe(res => this.categories.set(res || []));
  }

  loadProducts() {
    this.loading.set(true);
    const params: string[] = [];
    if (this.query) params.push(`q=${encodeURIComponent(this.query)}`);
    if (this.categoryFilter) params.push(`categoryId=${this.categoryFilter}`);
    params.push(`page=${this.page()}`);
    params.push(`size=${this.size}`);
    const qs = params.length ? `?${params.join('&')}` : '';
    this.api.get<any>(`/api/products${qs}`).subscribe({
      next: res => {
        const content = res?.content || [];
        this.products.set(content);
        this.totalPages.set(res?.totalPages ?? 0);
        this.totalElements.set(res?.totalElements ?? content.length);
      },
      error: (err) => {
        this.toast.error(err.error?.message || 'Failed to load products');
      },
      complete: () => this.loading.set(false)
    });
  }

  applyFilters() {
    this.page.set(0);
    this.loadProducts();
  }

  clearFilters() {
    this.query = '';
    this.categoryFilter = null;
    this.statusFilter = 'ALL';
    this.applyFilters();
  }

  previousPage() {
    if (this.page() === 0) return;
    this.page.set(this.page() - 1);
    this.loadProducts();
  }

  nextPage() {
    if (this.page() + 1 >= this.totalPages()) return;
    this.page.set(this.page() + 1);
    this.loadProducts();
  }

  updateField(field: string, value: any) {
    this.form.set({ ...this.form(), [field]: value });
  }

  updateNumber(field: string, value: any) {
    const num = value === '' ? 0 : Number(value);
    this.form.set({ ...this.form(), [field]: Number.isNaN(num) ? 0 : num });
  }

  addImage() {
    const images = [...this.form().images, { url: '', primary: this.form().images.length === 0 }];
    this.form.set({ ...this.form(), images });
  }

  updateImageUrl(index: number, value: string) {
    const images = this.form().images.map((img, i) => (i === index ? { ...img, url: value } : img));
    this.form.set({ ...this.form(), images });
  }

  setPrimary(index: number) {
    const images = this.form().images.map((img, i) => ({ ...img, primary: i === index }));
    this.form.set({ ...this.form(), images });
  }

  removeImage(index: number) {
    const images = this.form().images.filter((_, i) => i !== index);
    if (images.length > 0 && !images.some(img => img.primary)) {
      images[0].primary = true;
    }
    this.form.set({ ...this.form(), images });
  }

  resetForm() {
    this.form.set(this.emptyForm());
  }

  openCreateModal() {
    this.resetForm();
    this.showFormModal.set(true);
  }

  // openEditModal already defined above, remove duplicate

  // closeFormModal already defined above, remove duplicate

  openQuickCategoryModal() {
    if (!this.canManageCategory()) {
      this.toast.error('Access denied: missing category permission');
      return;
    }
    this.showQuickCategory.set(true);
  }

  cancelQuickCategory() {
    this.showQuickCategory.set(false);
    this.quickCategoryKm.set('');
    this.quickCategoryEn.set('');
  }

  createQuickCategory() {
    if (!this.canManageCategory()) {
      this.toast.error('Access denied: missing category permission');
      return;
    }
    const nameKm = this.quickCategoryKm().trim();
    const nameEn = this.quickCategoryEn().trim();
    if (!nameKm || !nameEn) {
      this.toast.error('Please enter both category names');
      return;
    }
    this.loading.set(true);
    this.api.post<any>('/api/categories', { nameKm, nameEn, active: true }).subscribe({
      next: (category) => {
        this.categories.set([category, ...this.categories()]);
        this.updateField('categoryId', category.id);
        this.toast.success('Category added');
        this.cancelQuickCategory();
      },
      error: (err: any) => {
        this.toast.error(err.error?.message || 'Failed to add category');
      },
      complete: () => this.loading.set(false)
    });
  }

  edit(product: Product) {
    const images = (product.images || []).map(img => ({
      url: img.url,
      primary: !!img.primary
    }));
    const imageUrl = product.imageUrl || images.find(img => img.primary)?.url || '';
    this.form.set({
      id: product.id,
      sku: product.sku,
      barcode: product.barcode,
      nameEn: product.nameEn,
      nameKm: product.nameKm,
      cost: product.cost || 0,
      price: product.price,
      active: product.active ?? true,
      sellable: true,
      purchasable: false,
      trackInventory: product.trackInventory ?? true,
      productType: 'SALE_ITEM',
      lowStockThreshold: 5,
      categoryId: product.categoryId ?? null,
      imageUrl,
      images
    });
  }

  save() {
    const payload = this.form();
    if (!payload.sku.trim() || !payload.barcode.trim() || !payload.nameEn.trim() || !payload.nameKm.trim()) {
      this.toast.error('Please fill in SKU, barcode, and names');
      return;
    }
    if (!payload.categoryId) {
      this.toast.error('Please select a category');
      return;
    }

    const images = payload.images
      .filter(img => img.url && img.url.trim())
      .map(img => ({ url: img.url.trim(), primary: img.primary }));
    if (images.length > 0 && !images.some(img => img.primary)) {
      images[0].primary = true;
    }

    const request = {
      sku: payload.sku.trim(),
      barcode: payload.barcode.trim(),
      nameEn: payload.nameEn.trim(),
      nameKm: payload.nameKm.trim(),
      cost: payload.cost,
      price: payload.price,
      active: payload.active,
      sellable: payload.sellable ?? true,
      purchasable: payload.purchasable ?? false,
      trackInventory: payload.trackInventory ?? true,
      productType: payload.productType || 'SALE_ITEM',
      lowStockThreshold: Number(payload.lowStockThreshold ?? 5),
      categoryId: payload.categoryId,
      imageUrl: payload.imageUrl?.trim() || null,
      images
    };

    this.loading.set(true);
    const action = payload.id
      ? this.api.put(`/api/products/${payload.id}`, request)
      : this.api.post('/api/products', request);

    action.subscribe({
      next: () => {
        this.toast.success(payload.id ? 'Product updated' : 'Product created');
        this.resetForm();
        this.loadProducts();
        this.closeFormModal();
      },
      error: (err) => {
        this.toast.error(err.error?.message || 'Failed to save product');
      },
      complete: () => this.loading.set(false)
    });
  }

  remove(product: Product) {
    if (!confirm(`Delete ${product.nameEn}?`)) return;
    this.api.delete(`/api/products/${product.id}`).subscribe({
      next: () => {
        this.toast.success('Product deleted');
        this.loadProducts();
      },
      error: (err: any) => {
        this.toast.error(err.error?.message || 'Failed to delete product');
      }
    });
  }
}
