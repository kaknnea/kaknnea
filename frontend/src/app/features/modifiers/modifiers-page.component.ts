import { Component, computed, inject, signal } from '@angular/core';
import { NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { ModifierGroup, ModifierOption } from '../../pos/models/modifier.model';
import { Product } from '../../pos/models/product.model';

interface ModifierGroupForm {
  id: number | null;
  nameEn: string;
  nameKm: string;
  required: boolean;
  multiSelect: boolean;
  active: boolean;
  displayOrder: number;
}

interface ModifierOptionForm {
  id: number | null;
  nameEn: string;
  nameKm: string;
  priceDelta: number;
  active: boolean;
  displayOrder: number;
}

@Component({
  selector: 'app-modifiers-page',
  imports: [NgClass, FormsModule],
  template: `
    <div class="pos-page animate-slideUp">
      <div class="pos-section">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="pos-label">🧩 Modifiers</div>
            <div class="pos-heading">Add-ons & Options</div>
            <div class="pos-subtitle">
              Create modifier groups, options, and assign them to products.
            </div>
          </div>
          <div class="flex items-center gap-2">
            <div class="pos-tag bg-indigo-100 text-indigo-700 border-indigo-200">
              {{ groups().length }} groups
            </div>
            <button class="pos-secondary-button" (click)="openGroupModal()">＋ New Group</button>
          </div>
        </div>
      </div>

      <div class="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <div class="pos-section">
          <div class="flex items-center justify-between">
            <div>
              <div class="pos-label">Groups</div>
              <div class="text-lg font-semibold text-slate-900">Modifier groups</div>
            </div>
            <button class="pos-secondary-button" (click)="loadGroups()">Refresh</button>
          </div>
          <div class="mt-4 flex flex-wrap items-center gap-2">
            <input
              class="pos-input flex-1"
              placeholder="Search groups"
              [ngModel]="groupQuery()"
              (ngModelChange)="updateGroupQuery($event)"
            />
            <div class="pos-tag">{{ filteredGroups().length }} results</div>
          </div>

          @if (filteredGroups().length === 0) {
            <div class="mt-6 text-sm text-slate-500">No groups yet.</div>
          }
          <div class="mt-4 space-y-2">
            @for (g of pagedGroups(); track g) {
              <button
                class="w-full rounded-xl border px-4 py-3 text-left transition"
                [ngClass]="
                  selectedGroup()?.id === g.id
                    ? 'border-indigo-300 bg-indigo-50'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                "
                (click)="selectGroup(g)"
              >
                <div class="flex items-center justify-between">
                  <div>
                    <div class="font-semibold text-slate-900">{{ g.nameKm }} • {{ g.nameEn }}</div>
                    <div class="text-xs text-slate-500">
                      {{ g.required ? 'Required' : 'Optional' }} •
                      {{ g.multiSelect ? 'Multi-select' : 'Single-select' }}
                    </div>
                  </div>
                  <span
                    class="pos-pill"
                    [ngClass]="g.active ? 'pos-pill-success' : 'pos-pill-danger'"
                    >{{ g.active ? 'Active' : 'Inactive' }}</span
                  >
                </div>
              </button>
            }
          </div>
          @if (filteredGroups().length) {
            <div class="mt-4 flex items-center justify-between text-xs text-slate-500">
              <span>Page {{ groupPageSafe() }} of {{ groupTotalPages() }}</span>
              <div class="flex gap-2">
                <button
                  class="pos-secondary-button min-h-0 px-3 py-1.5"
                  (click)="previousGroupPage()"
                  [disabled]="groupPageSafe() <= 1"
                >
                  Prev
                </button>
                <button
                  class="pos-secondary-button min-h-0 px-3 py-1.5"
                  (click)="nextGroupPage()"
                  [disabled]="groupPageSafe() >= groupTotalPages()"
                >
                  Next
                </button>
              </div>
            </div>
          }
        </div>

        @if (selectedGroup(); as group) {
          <div class="pos-section">
            <div class="flex items-center justify-between">
              <div>
                <div class="pos-label">Options</div>
                <div class="text-lg font-semibold text-slate-900">{{ group.nameEn }}</div>
              </div>
              <div class="flex items-center gap-2">
                <button class="pos-secondary-button" (click)="openOptionModal()">
                  ＋ Add Option
                </button>
                <button class="pos-secondary-button" (click)="openGroupModal(group)">
                  Edit Group
                </button>
                <button class="pos-secondary-button" (click)="deleteGroup(group)">Delete</button>
              </div>
            </div>
            <div class="mt-4 space-y-2">
              <div class="flex flex-wrap items-center gap-2">
                <input
                  class="pos-input flex-1"
                  placeholder="Search options"
                  [ngModel]="optionQuery()"
                  (ngModelChange)="updateOptionQuery($event)"
                />
                <div class="pos-tag">{{ filteredOptions().length }} results</div>
              </div>
              @for (opt of pagedOptions(); track opt) {
                <div
                  class="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2"
                >
                  <div>
                    <div class="font-semibold text-slate-900">
                      {{ opt.nameKm }} • {{ opt.nameEn }}
                    </div>
                    <div class="text-xs text-slate-500">Delta: ៛ {{ opt.priceDelta }}</div>
                  </div>
                  <div class="flex items-center gap-2">
                    <span
                      class="pos-pill"
                      [ngClass]="opt.active ? 'pos-pill-success' : 'pos-pill-danger'"
                      >{{ opt.active ? 'Active' : 'Inactive' }}</span
                    >
                    <button
                      class="pos-secondary-button min-h-0 px-3 py-1.5"
                      (click)="openOptionModal(opt)"
                    >
                      Edit
                    </button>
                    <button
                      class="pos-secondary-button min-h-0 px-3 py-1.5"
                      (click)="deleteOption(opt)"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              }
              @if (!filteredOptions().length) {
                <div class="text-xs text-slate-400">No options yet.</div>
              }
              @if (filteredOptions().length) {
                <div class="mt-3 flex items-center justify-between text-xs text-slate-500">
                  <span>Page {{ optionPageSafe() }} of {{ optionTotalPages() }}</span>
                  <div class="flex gap-2">
                    <button
                      class="pos-secondary-button min-h-0 px-3 py-1.5"
                      (click)="previousOptionPage()"
                      [disabled]="optionPageSafe() <= 1"
                    >
                      Prev
                    </button>
                    <button
                      class="pos-secondary-button min-h-0 px-3 py-1.5"
                      (click)="nextOptionPage()"
                      [disabled]="optionPageSafe() >= optionTotalPages()"
                    >
                      Next
                    </button>
                  </div>
                </div>
              }
            </div>
            <div class="mt-6">
              <div class="flex items-center justify-between">
                <div>
                  <div class="pos-label">Assign Products</div>
                  <div class="text-sm text-slate-500">Select products that use this group.</div>
                </div>
                <button
                  class="pos-button min-h-0 px-4 py-2"
                  (click)="saveAssignments()"
                  [disabled]="loading()"
                >
                  Save
                </button>
              </div>
              <div class="mt-3 flex flex-wrap items-center gap-2">
                <input
                  class="pos-input flex-1"
                  placeholder="Search products"
                  [ngModel]="productQuery()"
                  (ngModelChange)="updateProductQuery($event)"
                />
                <div class="pos-tag">{{ filteredProducts().length }} results</div>
              </div>
              <div
                class="mt-3 max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white/80"
              >
                @for (p of pagedProducts(); track p) {
                  <label
                    class="flex items-center justify-between px-3 py-2 border-b border-slate-100"
                  >
                    <div class="text-sm text-slate-700">{{ p.nameKm }} • {{ p.nameEn }}</div>
                    <input
                      type="checkbox"
                      [checked]="isAssigned(p.id)"
                      (change)="toggleAssigned(p.id, $event.target.checked)"
                    />
                  </label>
                }
              </div>
              @if (filteredProducts().length) {
                <div class="mt-3 flex items-center justify-between text-xs text-slate-500">
                  <span>Page {{ productPageSafe() }} of {{ productTotalPages() }}</span>
                  <div class="flex gap-2">
                    <button
                      class="pos-secondary-button min-h-0 px-3 py-1.5"
                      (click)="previousProductPage()"
                      [disabled]="productPageSafe() <= 1"
                    >
                      Prev
                    </button>
                    <button
                      class="pos-secondary-button min-h-0 px-3 py-1.5"
                      (click)="nextProductPage()"
                      [disabled]="productPageSafe() >= productTotalPages()"
                    >
                      Next
                    </button>
                  </div>
                </div>
              }
            </div>
          </div>
        }
      </div>

      @if (showGroupModal()) {
        <div class="pos-modal" (click)="closeGroupModal()">
          <div class="pos-modal-card max-w-lg" (click)="$event.stopPropagation()">
            <div class="flex items-center justify-between">
              <div>
                <div class="pos-label">Modifier Group</div>
                <div class="text-lg font-semibold text-slate-900">
                  {{ groupForm().id ? 'Edit Group' : 'New Group' }}
                </div>
              </div>
              <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="closeGroupModal()">
                Close
              </button>
            </div>
            <div class="mt-4 grid gap-3">
              <input
                class="pos-input"
                placeholder="Name (KM)"
                [(ngModel)]="groupForm().nameKm"
                (ngModelChange)="updateGroupForm('nameKm', $event)"
              />
              <input
                class="pos-input"
                placeholder="Name (EN)"
                [(ngModel)]="groupForm().nameEn"
                (ngModelChange)="updateGroupForm('nameEn', $event)"
              />
              <div class="grid grid-cols-2 gap-2">
                <label class="flex items-center gap-2 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    [checked]="groupForm().required"
                    (change)="updateGroupForm('required', $event.target.checked)"
                  />
                  Required
                </label>
                <label class="flex items-center gap-2 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    [checked]="groupForm().multiSelect"
                    (change)="updateGroupForm('multiSelect', $event.target.checked)"
                  />
                  Multi-select
                </label>
              </div>
              <label class="flex items-center gap-2 text-sm text-slate-600">
                <input
                  type="checkbox"
                  [checked]="groupForm().active"
                  (change)="updateGroupForm('active', $event.target.checked)"
                />
                Active
              </label>
              <input
                class="pos-input"
                placeholder="Display order"
                type="number"
                [(ngModel)]="groupForm().displayOrder"
                (ngModelChange)="updateGroupForm('displayOrder', $event)"
              />
            </div>
            <div class="mt-6 flex justify-end gap-2">
              <button class="pos-secondary-button" (click)="closeGroupModal()">Cancel</button>
              <button class="pos-button" (click)="saveGroup()" [disabled]="loading()">Save</button>
            </div>
          </div>
        </div>
      }

      @if (showOptionModal()) {
        <div class="pos-modal" (click)="closeOptionModal()">
          <div class="pos-modal-card max-w-lg" (click)="$event.stopPropagation()">
            <div class="flex items-center justify-between">
              <div>
                <div class="pos-label">Option</div>
                <div class="text-lg font-semibold text-slate-900">
                  {{ optionForm().id ? 'Edit Option' : 'New Option' }}
                </div>
              </div>
              <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="closeOptionModal()">
                Close
              </button>
            </div>
            <div class="mt-4 grid gap-3">
              <input
                class="pos-input"
                placeholder="Name (KM)"
                [(ngModel)]="optionForm().nameKm"
                (ngModelChange)="updateOptionForm('nameKm', $event)"
              />
              <input
                class="pos-input"
                placeholder="Name (EN)"
                [(ngModel)]="optionForm().nameEn"
                (ngModelChange)="updateOptionForm('nameEn', $event)"
              />
              <input
                class="pos-input"
                placeholder="Price delta (KHR)"
                type="number"
                [(ngModel)]="optionForm().priceDelta"
                (ngModelChange)="updateOptionForm('priceDelta', $event)"
              />
              <label class="flex items-center gap-2 text-sm text-slate-600">
                <input
                  type="checkbox"
                  [checked]="optionForm().active"
                  (change)="updateOptionForm('active', $event.target.checked)"
                />
                Active
              </label>
              <input
                class="pos-input"
                placeholder="Display order"
                type="number"
                [(ngModel)]="optionForm().displayOrder"
                (ngModelChange)="updateOptionForm('displayOrder', $event)"
              />
            </div>
            <div class="mt-6 flex justify-end gap-2">
              <button class="pos-secondary-button" (click)="closeOptionModal()">Cancel</button>
              <button class="pos-button" (click)="saveOption()" [disabled]="loading()">Save</button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class ModifiersPageComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);

  groups = signal<ModifierGroup[]>([]);
  selectedGroup = signal<ModifierGroup | null>(null);
  products = signal<Product[]>([]);
  assignedProductIds = signal<number[]>([]);
  loading = signal(false);

  groupQuery = signal('');
  optionQuery = signal('');
  productQuery = signal('');

  groupPage = signal(1);
  optionPage = signal(1);
  productPage = signal(1);

  groupPageSize = 8;
  optionPageSize = 6;
  productPageSize = 8;

  showGroupModal = signal(false);
  showOptionModal = signal(false);

  groupForm = signal<ModifierGroupForm>(this.emptyGroupForm());
  optionForm = signal<ModifierOptionForm>(this.emptyOptionForm());

  filteredGroups = computed(() => {
    const query = this.groupQuery().trim().toLowerCase();
    if (!query) return this.groups();
    return this.groups().filter(
      group =>
        group.nameEn.toLowerCase().includes(query) || group.nameKm.toLowerCase().includes(query)
    );
  });

  groupTotalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredGroups().length / this.groupPageSize))
  );
  groupPageSafe = computed(() => Math.min(this.groupPage(), this.groupTotalPages()));
  pagedGroups = computed(() => {
    const start = (this.groupPageSafe() - 1) * this.groupPageSize;
    return this.filteredGroups().slice(start, start + this.groupPageSize);
  });

  filteredOptions = computed(() => {
    const query = this.optionQuery().trim().toLowerCase();
    const options = this.selectedGroup()?.options || [];
    if (!query) return options;
    return options.filter(
      option =>
        option.nameEn.toLowerCase().includes(query) || option.nameKm.toLowerCase().includes(query)
    );
  });

  optionTotalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredOptions().length / this.optionPageSize))
  );
  optionPageSafe = computed(() => Math.min(this.optionPage(), this.optionTotalPages()));
  pagedOptions = computed(() => {
    const start = (this.optionPageSafe() - 1) * this.optionPageSize;
    return this.filteredOptions().slice(start, start + this.optionPageSize);
  });

  filteredProducts = computed(() => {
    const query = this.productQuery().trim().toLowerCase();
    if (!query) return this.products();
    return this.products().filter(
      product =>
        product.nameEn.toLowerCase().includes(query) || product.nameKm.toLowerCase().includes(query)
    );
  });

  productTotalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredProducts().length / this.productPageSize))
  );
  productPageSafe = computed(() => Math.min(this.productPage(), this.productTotalPages()));
  pagedProducts = computed(() => {
    const start = (this.productPageSafe() - 1) * this.productPageSize;
    return this.filteredProducts().slice(start, start + this.productPageSize);
  });

  constructor() {
    this.loadGroups();
    this.loadProducts();
  }

  private emptyGroupForm(): ModifierGroupForm {
    return {
      id: null,
      nameEn: '',
      nameKm: '',
      required: false,
      multiSelect: false,
      active: true,
      displayOrder: 0,
    };
  }

  private emptyOptionForm(): ModifierOptionForm {
    return {
      id: null,
      nameEn: '',
      nameKm: '',
      priceDelta: 0,
      active: true,
      displayOrder: 0,
    };
  }

  loadGroups() {
    this.api.get<ModifierGroup[]>('/api/modifiers/groups').subscribe({
      next: res => {
        this.groups.set(res || []);
        this.groupPage.set(1);
        const current = this.selectedGroup();
        if (current) {
          const updated = (res || []).find(g => g.id === current.id) || null;
          this.selectedGroup.set(updated);
        }
      },
      error: (err: any) => this.toast.error(err.error?.message || 'Failed to load groups'),
    });
  }

  loadProducts() {
    this.api.get<any>('/api/products?size=200').subscribe({
      next: res => {
        this.products.set(res?.content || []);
        this.productPage.set(1);
      },
      error: (err: any) => this.toast.error(err.error?.message || 'Failed to load products'),
    });
  }

  selectGroup(group: ModifierGroup) {
    this.selectedGroup.set(group);
    this.optionQuery.set('');
    this.optionPage.set(1);
    this.loadGroupProducts(group.id);
  }

  loadGroupProducts(groupId: number) {
    this.api.get<number[]>(`/api/modifiers/groups/${groupId}/products`).subscribe({
      next: res => this.assignedProductIds.set(res || []),
      error: (err: any) => this.toast.error(err.error?.message || 'Failed to load assignments'),
    });
  }

  updateGroupQuery(value: string) {
    this.groupQuery.set(value);
    this.groupPage.set(1);
  }

  updateOptionQuery(value: string) {
    this.optionQuery.set(value);
    this.optionPage.set(1);
  }

  updateProductQuery(value: string) {
    this.productQuery.set(value);
    this.productPage.set(1);
  }

  nextGroupPage() {
    this.groupPage.set(Math.min(this.groupPage() + 1, this.groupTotalPages()));
  }

  previousGroupPage() {
    this.groupPage.set(Math.max(1, this.groupPage() - 1));
  }

  nextOptionPage() {
    this.optionPage.set(Math.min(this.optionPage() + 1, this.optionTotalPages()));
  }

  previousOptionPage() {
    this.optionPage.set(Math.max(1, this.optionPage() - 1));
  }

  nextProductPage() {
    this.productPage.set(Math.min(this.productPage() + 1, this.productTotalPages()));
  }

  previousProductPage() {
    this.productPage.set(Math.max(1, this.productPage() - 1));
  }

  isAssigned(productId: number): boolean {
    return this.assignedProductIds().includes(productId);
  }

  toggleAssigned(productId: number, checked: boolean) {
    const set = new Set(this.assignedProductIds());
    if (checked) set.add(productId);
    else set.delete(productId);
    this.assignedProductIds.set([...set]);
  }

  saveAssignments() {
    const group = this.selectedGroup();
    if (!group) return;
    this.loading.set(true);
    this.api
      .put(`/api/modifiers/groups/${group.id}/products`, this.assignedProductIds())
      .subscribe({
        next: () => this.toast.success('Assignments saved'),
        error: (err: any) => this.toast.error(err.error?.message || 'Failed to save assignments'),
        complete: () => this.loading.set(false),
      });
  }

  openGroupModal(group?: ModifierGroup) {
    if (group) {
      this.groupForm.set({
        id: group.id,
        nameEn: group.nameEn,
        nameKm: group.nameKm,
        required: group.required,
        multiSelect: group.multiSelect,
        active: group.active,
        displayOrder: group.displayOrder,
      });
    } else {
      this.groupForm.set(this.emptyGroupForm());
    }
    this.showGroupModal.set(true);
  }

  closeGroupModal() {
    this.showGroupModal.set(false);
  }

  updateGroupForm(field: keyof ModifierGroupForm, value: any) {
    this.groupForm.set({ ...this.groupForm(), [field]: value });
  }

  saveGroup() {
    const payload = this.groupForm();
    if (!payload.nameEn.trim() || !payload.nameKm.trim()) {
      this.toast.error('Please enter group names');
      return;
    }
    this.loading.set(true);
    const request = {
      nameEn: payload.nameEn.trim(),
      nameKm: payload.nameKm.trim(),
      required: payload.required,
      multiSelect: payload.multiSelect,
      active: payload.active,
      displayOrder: Number(payload.displayOrder) || 0,
    };
    const action = payload.id
      ? this.api.put(`/api/modifiers/groups/${payload.id}`, request)
      : this.api.post('/api/modifiers/groups', request);

    action.subscribe({
      next: (res: any) => {
        this.toast.success(payload.id ? 'Group updated' : 'Group created');
        this.showGroupModal.set(false);
        this.loadGroups();
        if (res?.id) {
          this.selectGroup(res);
        }
      },
      error: (err: any) => this.toast.error(err.error?.message || 'Failed to save group'),
      complete: () => this.loading.set(false),
    });
  }

  deleteGroup(group: ModifierGroup) {
    if (!confirm(`Delete group ${group.nameEn}?`)) return;
    this.api.delete(`/api/modifiers/groups/${group.id}`).subscribe({
      next: () => {
        this.toast.success('Group deleted');
        this.selectedGroup.set(null);
        this.loadGroups();
      },
      error: (err: any) => this.toast.error(err.error?.message || 'Failed to delete group'),
    });
  }

  openOptionModal(option?: ModifierOption) {
    if (!this.selectedGroup()) return;
    if (option) {
      this.optionForm.set({
        id: option.id,
        nameEn: option.nameEn,
        nameKm: option.nameKm,
        priceDelta: Number(option.priceDelta) || 0,
        active: option.active,
        displayOrder: option.displayOrder,
      });
    } else {
      this.optionForm.set(this.emptyOptionForm());
    }
    this.showOptionModal.set(true);
  }

  closeOptionModal() {
    this.showOptionModal.set(false);
  }

  updateOptionForm(field: keyof ModifierOptionForm, value: any) {
    this.optionForm.set({ ...this.optionForm(), [field]: value });
  }

  saveOption() {
    const group = this.selectedGroup();
    if (!group) return;
    const payload = this.optionForm();
    if (!payload.nameEn.trim() || !payload.nameKm.trim()) {
      this.toast.error('Please enter option names');
      return;
    }
    this.loading.set(true);
    const request = {
      nameEn: payload.nameEn.trim(),
      nameKm: payload.nameKm.trim(),
      priceDelta: Number(payload.priceDelta) || 0,
      active: payload.active,
      displayOrder: Number(payload.displayOrder) || 0,
    };
    const action = payload.id
      ? this.api.put(`/api/modifiers/options/${payload.id}`, request)
      : this.api.post(`/api/modifiers/groups/${group.id}/options`, request);

    action.subscribe({
      next: () => {
        this.toast.success(payload.id ? 'Option updated' : 'Option created');
        this.showOptionModal.set(false);
        this.loadGroups();
      },
      error: (err: any) => this.toast.error(err.error?.message || 'Failed to save option'),
      complete: () => this.loading.set(false),
    });
  }

  deleteOption(option: ModifierOption) {
    if (!confirm(`Delete option ${option.nameEn}?`)) return;
    this.api.delete(`/api/modifiers/options/${option.id}`).subscribe({
      next: () => {
        this.toast.success('Option deleted');
        this.loadGroups();
      },
      error: (err: any) => this.toast.error(err.error?.message || 'Failed to delete option'),
    });
  }
}
