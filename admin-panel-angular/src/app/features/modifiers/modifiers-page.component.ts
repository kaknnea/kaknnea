import { Component, computed, HostListener, inject, signal } from '@angular/core';
import { NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { ModifierGroup, ModifierOption } from '../../pos/models/modifier.model';
import { Product } from '../../pos/models/product.model';
import { IconComponent } from '../../shared/components/icon/icon.component';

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
  imports: [NgClass, FormsModule, IconComponent],
  template: `
    <div class="pos-page animate-slideUp modifier-workspace">
      <div class="pos-section">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="pos-label">
              <app-icon name="tune" size="1.25rem" ariaHidden="true"></app-icon> Modifiers
            </div>
            <div class="pos-heading">Add-ons & Options</div>
            <div class="pos-subtitle">
              Create modifier groups, price deltas, and assign them to sale products.
            </div>
          </div>
          <div class="flex items-center gap-2">
            <div class="pos-tag">{{ groups().length }} groups</div>
            <button class="pos-secondary-button" (click)="loadGroups()">
              <app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon> Refresh
            </button>
            <button class="pos-button" (click)="openGroupDrawer()">
              <app-icon name="add" size="1rem" ariaHidden="true"></app-icon> New Group
            </button>
          </div>
        </div>
      </div>

      <div class="grid gap-4 xl:grid-cols-[1.05fr_1.35fr]">
        <div class="pos-section">
          <div class="flex items-center justify-between gap-3">
            <div>
              <div class="pos-label">Groups</div>
              <div class="text-lg font-semibold text-slate-900">Modifier groups</div>
            </div>
            <input
              class="pos-input !min-h-0 w-56 px-3 py-2"
              placeholder="Search groups"
              [ngModel]="groupQuery()"
              (ngModelChange)="updateGroupQuery($event)"
            />
          </div>

          @if (filteredGroups().length === 0) {
            <div class="empty-state">
              <app-icon name="tune" size="3.5rem" ariaHidden="true"></app-icon>
              <strong>No groups yet</strong>
              <span>Create the first modifier group to start attaching add-ons to products.</span>
            </div>
          }

          @if (filteredGroups().length > 0) {
            <div class="group-list">
              @for (group of pagedGroups(); track group) {
                <button
                  class="group-item"
                  [ngClass]="selectedGroup()?.id === group.id ? 'group-item-active' : ''"
                  (click)="selectGroup(group)"
                >
                  <div class="flex items-start justify-between gap-3">
                    <div class="min-w-0">
                      <div class="font-semibold text-slate-900">
                        {{ group.nameKm }} • {{ group.nameEn }}
                      </div>
                      <div class="mt-1 text-xs text-slate-500">
                        {{ group.required ? 'Required' : 'Optional' }} •
                        {{ group.multiSelect ? 'Multi-select' : 'Single select' }} •
                        {{ group.options?.length || 0 }} options
                      </div>
                    </div>
                    <span
                      class="pos-pill"
                      [ngClass]="group.active ? 'pos-pill-success' : 'pos-pill-danger'"
                    >
                      {{ group.active ? 'Active' : 'Inactive' }}
                    </span>
                  </div>
                </button>
              }
            </div>
          }

          @if (filteredGroups().length > 0) {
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
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div class="pos-label">Workspace</div>
                <div class="text-lg font-semibold text-slate-900">{{ group.nameEn }}</div>
                <div class="text-sm text-slate-500">{{ group.nameKm }}</div>
              </div>
              <div class="flex flex-wrap gap-2">
                <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="openOptionDrawer()">
                  <app-icon name="add" size="1rem" ariaHidden="true"></app-icon> Add Option
                </button>
                <button
                  class="pos-secondary-button min-h-0 px-3 py-2"
                  (click)="openGroupDrawer(group)"
                >
                  Edit Group
                </button>
                <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="deleteGroup(group)">
                  Delete
                </button>
              </div>
            </div>
            <div class="grid gap-4 xl:grid-cols-[0.95fr_1.05fr] mt-4">
              <div class="rounded-2xl border border-slate-200 bg-white/85 p-4">
                <div class="flex items-center justify-between gap-3">
                  <div>
                    <div class="pos-label">Options</div>
                    <div class="text-base font-semibold text-slate-900">Price deltas</div>
                  </div>
                  <input
                    class="pos-input !min-h-0 w-44 px-3 py-2"
                    placeholder="Search options"
                    [ngModel]="optionQuery()"
                    (ngModelChange)="updateOptionQuery($event)"
                  />
                </div>
                <div class="option-list">
                  @for (option of pagedOptions(); track option) {
                    <div class="option-item">
                      <div>
                        <div class="font-semibold text-slate-900">
                          {{ option.nameKm }} • {{ option.nameEn }}
                        </div>
                        <div class="text-xs text-slate-500">Delta: ៛ {{ option.priceDelta }}</div>
                      </div>
                      <div class="flex items-center gap-2">
                        <span
                          class="pos-pill"
                          [ngClass]="option.active ? 'pos-pill-success' : 'pos-pill-danger'"
                          >{{ option.active ? 'Active' : 'Inactive' }}</span
                        >
                        <button
                          class="pos-secondary-button min-h-0 px-3 py-1.5"
                          (click)="openOptionDrawer(option)"
                        >
                          Edit
                        </button>
                        <button
                          class="pos-secondary-button min-h-0 px-3 py-1.5"
                          (click)="deleteOption(option)"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  }
                  @if (filteredOptions().length === 0) {
                    <div class="text-xs text-slate-400">No options yet.</div>
                  }
                </div>
              </div>
              <div class="rounded-2xl border border-slate-200 bg-white/85 p-4">
                <div class="flex items-center justify-between gap-3">
                  <div>
                    <div class="pos-label">Assignments</div>
                    <div class="text-base font-semibold text-slate-900">Linked products</div>
                  </div>
                  <button
                    class="pos-button min-h-0 px-4 py-2"
                    (click)="saveAssignments()"
                    [disabled]="loading()"
                  >
                    Save
                  </button>
                </div>
                <div class="mt-3 flex items-center gap-2">
                  <input
                    class="pos-input flex-1"
                    placeholder="Search products"
                    [ngModel]="productQuery()"
                    (ngModelChange)="updateProductQuery($event)"
                  />
                  <div class="pos-tag">{{ filteredProducts().length }} items</div>
                </div>
                <div class="assignment-list">
                  @for (product of pagedProducts(); track product) {
                    <label class="assignment-item">
                      <div class="min-w-0">
                        <div class="font-medium text-slate-900">{{ product.nameEn }}</div>
                        <div class="text-xs text-slate-400">
                          {{ product.categoryNameEn || 'Unassigned' }}
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        [checked]="isAssigned(product.id)"
                        (change)="toggleAssigned(product.id, $any($event.target).checked)"
                      />
                    </label>
                  }
                </div>
              </div>
            </div>
          </div>
        }
      </div>

      <!-- Group delete confirm -->
      @if (deleteConfirmGroup()) {
        <div class="pos-modal">
          <div
            class="pos-modal-card max-w-sm"
            style="text-align:center;gap:1rem;display:flex;flex-direction:column;align-items:center;"
          >
            <span class="material-symbols-outlined" style="font-size:2.5rem;color:#ea580c"
              >warning</span
            >
            <div class="text-lg font-semibold text-slate-900">Delete Modifier Group?</div>
            <p class="text-sm text-slate-500">
              Delete <strong>{{ deleteConfirmGroup()?.nameEn }}</strong> and all its options? This
              cannot be undone.
            </p>
            <div style="display:flex;gap:0.5rem;width:100%;">
              <button class="pos-secondary-button flex-1" (click)="deleteConfirmGroup.set(null)">
                Cancel
              </button>
              <button
                class="pos-button flex-1"
                style="background:#dc2626;border-color:#dc2626;"
                (click)="confirmDeleteGroup()"
              >
                Delete Group
              </button>
            </div>
          </div>
        </div>
      }

      <!-- Option delete confirm -->
      @if (deleteConfirmOption()) {
        <div class="pos-modal">
          <div
            class="pos-modal-card max-w-sm"
            style="text-align:center;gap:1rem;display:flex;flex-direction:column;align-items:center;"
          >
            <span class="material-symbols-outlined" style="font-size:2.5rem;color:#ea580c"
              >warning</span
            >
            <div class="text-lg font-semibold text-slate-900">Delete Option?</div>
            <p class="text-sm text-slate-500">
              Delete option <strong>{{ deleteConfirmOption()?.nameEn }}</strong
              >? This cannot be undone.
            </p>
            <div style="display:flex;gap:0.5rem;width:100%;">
              <button class="pos-secondary-button flex-1" (click)="deleteConfirmOption.set(null)">
                Cancel
              </button>
              <button
                class="pos-button flex-1"
                style="background:#dc2626;border-color:#dc2626;"
                (click)="confirmDeleteOption()"
              >
                Delete Option
              </button>
            </div>
          </div>
        </div>
      }

      @if (drawerOpen()) {
        <div class="drawer-overlay" (click)="closeDrawer()"></div>
      }
      @if (drawerOpen()) {
        <aside class="modifier-drawer">
          <div class="drawer-header">
            <div>
              <div class="pos-label">
                {{ drawerMode() === 'group' ? 'Modifier Group' : 'Modifier Option' }}
              </div>
              <div class="text-2xl font-semibold text-slate-900">
                {{
                  drawerMode() === 'group'
                    ? groupForm().id
                      ? 'Edit Group'
                      : 'New Group'
                    : optionForm().id
                      ? 'Edit Option'
                      : 'New Option'
                }}
              </div>
            </div>
            <button class="pos-secondary-button min-h-0 px-3 py-2" (click)="closeDrawer()">
              Close
            </button>
          </div>
          @if (drawerMode() === 'group') {
            <div class="drawer-body">
              <div class="drawer-section">
                <div class="drawer-section-title">Basics</div>
                <input
                  class="pos-input"
                  placeholder="Name (KM)"
                  [ngModel]="groupForm().nameKm"
                  (ngModelChange)="updateGroupForm('nameKm', $event)"
                />
                <input
                  class="pos-input"
                  placeholder="Name (EN)"
                  [ngModel]="groupForm().nameEn"
                  (ngModelChange)="updateGroupForm('nameEn', $event)"
                />
                <input
                  class="pos-input"
                  placeholder="Display order"
                  type="number"
                  [ngModel]="groupForm().displayOrder"
                  (ngModelChange)="updateGroupForm('displayOrder', $event)"
                />
              </div>
              <div class="drawer-section">
                <div class="drawer-section-title">Behavior</div>
                <label class="toggle-card">
                  <input
                    type="checkbox"
                    [checked]="groupForm().required"
                    (change)="updateGroupForm('required', $any($event.target).checked)"
                  />
                  <span>Required selection</span>
                </label>
                <label class="toggle-card">
                  <input
                    type="checkbox"
                    [checked]="groupForm().multiSelect"
                    (change)="updateGroupForm('multiSelect', $any($event.target).checked)"
                  />
                  <span>Allow multiple options</span>
                </label>
                <label class="toggle-card">
                  <input
                    type="checkbox"
                    [checked]="groupForm().active"
                    (change)="updateGroupForm('active', $any($event.target).checked)"
                  />
                  <span>Group active</span>
                </label>
              </div>
            </div>
          }
          @if (drawerMode() === 'option') {
            <div class="drawer-body">
              <div class="drawer-section">
                <div class="drawer-section-title">Option</div>
                <input
                  class="pos-input"
                  placeholder="Name (KM)"
                  [ngModel]="optionForm().nameKm"
                  (ngModelChange)="updateOptionForm('nameKm', $event)"
                />
                <input
                  class="pos-input"
                  placeholder="Name (EN)"
                  [ngModel]="optionForm().nameEn"
                  (ngModelChange)="updateOptionForm('nameEn', $event)"
                />
                <input
                  class="pos-input"
                  placeholder="Price delta (KHR)"
                  type="number"
                  [ngModel]="optionForm().priceDelta"
                  (ngModelChange)="updateOptionForm('priceDelta', $event)"
                />
                <input
                  class="pos-input"
                  placeholder="Display order"
                  type="number"
                  [ngModel]="optionForm().displayOrder"
                  (ngModelChange)="updateOptionForm('displayOrder', $event)"
                />
              </div>
              <div class="drawer-section">
                <div class="drawer-section-title">Availability</div>
                <label class="toggle-card">
                  <input
                    type="checkbox"
                    [checked]="optionForm().active"
                    (change)="updateOptionForm('active', $any($event.target).checked)"
                  />
                  <span>Option active</span>
                </label>
              </div>
            </div>
          }
          <div class="drawer-footer">
            <button class="pos-secondary-button" (click)="closeDrawer()">Cancel</button>
            <button
              class="pos-button"
              (click)="drawerMode() === 'group' ? saveGroup() : saveOption()"
              [disabled]="loading()"
            >
              Save
            </button>
          </div>
        </aside>
      }
    </div>
  `,
  styles: [
    `
      .modifier-workspace {
        gap: 1rem;
      }
      .group-list,
      .option-list,
      .assignment-list {
        display: grid;
        gap: 0.75rem;
        margin-top: 1rem;
      }
      .group-item {
        width: 100%;
        text-align: left;
        border: 1px solid #d7e0dc;
        border-radius: 1.1rem;
        background: rgba(255, 255, 255, 0.92);
        padding: 1rem;
        transition: 0.2s ease;
      }
      .group-item:hover,
      .group-item-active {
        background: rgba(239, 246, 255, 0.9);
        border-color: #93c5fd;
      }
      .option-item,
      .assignment-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        border: 1px solid #e4ebe7;
        border-radius: 1rem;
        background: #f8fbf9;
        padding: 0.85rem 0.95rem;
      }
      .empty-state {
        display: grid;
        place-items: center;
        gap: 0.5rem;
        padding: 2.5rem 1rem;
        color: #94a3b8;
        text-align: center;
      }
      .drawer-overlay {
        position: fixed;
        inset: 0;
        background: rgba(15, 23, 42, 0.38);
        backdrop-filter: blur(4px);
        z-index: 80;
      }
      .modifier-drawer {
        position: fixed;
        top: 0;
        right: 0;
        height: 100vh;
        width: min(560px, 100vw);
        background: #f8fbf9;
        border-left: 1px solid #d7e0dc;
        box-shadow: -24px 0 60px rgba(15, 23, 42, 0.18);
        z-index: 81;
        display: flex;
        flex-direction: column;
      }
      .drawer-header,
      .drawer-footer {
        padding: 1.2rem 1.3rem;
        border-bottom: 1px solid #e4ebe7;
        background: rgba(248, 251, 249, 0.96);
      }
      .drawer-body {
        flex: 1;
        overflow: auto;
        display: grid;
        gap: 1rem;
        padding: 1.25rem 1.3rem 6rem;
      }
      .drawer-footer {
        border-top: 1px solid #e4ebe7;
        border-bottom: 0;
        margin-top: auto;
        display: flex;
        justify-content: flex-end;
        gap: 0.75rem;
        position: sticky;
        bottom: 0;
      }
      .drawer-section {
        display: grid;
        gap: 0.85rem;
        padding: 1rem;
        border: 1px solid #d7e0dc;
        border-radius: 1.2rem;
        background: rgba(255, 255, 255, 0.88);
      }
      .drawer-section-title {
        color: #35574d;
        font-size: 0.78rem;
        font-weight: 800;
        letter-spacing: 0.16em;
        text-transform: uppercase;
      }
      .toggle-card {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        padding: 0.9rem 1rem;
        border: 1px solid #d7e0dc;
        border-radius: 1rem;
        background: #f8fbf9;
        color: #29483f;
        font-weight: 600;
      }
      @media (max-width: 880px) {
        .modifier-drawer {
          width: 100vw;
        }
      }
    `,
  ],
})
export class ModifiersPageComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);

  groups = signal<ModifierGroup[]>([]);
  selectedGroup = signal<ModifierGroup | null>(null);
  products = signal<Product[]>([]);
  assignedProductIds = signal<number[]>([]);
  loading = signal(false);
  deleteConfirmGroup = signal<ModifierGroup | null>(null);
  deleteConfirmOption = signal<ModifierOption | null>(null);

  drawerOpen = signal(false);
  drawerMode = signal<'group' | 'option'>('group');

  groupQuery = signal('');
  optionQuery = signal('');
  productQuery = signal('');

  groupPage = signal(1);
  optionPage = signal(1);
  productPage = signal(1);

  groupPageSize = 8;
  optionPageSize = 6;
  productPageSize = 8;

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

  @HostListener('document:keydown.escape')
  onEscape() {
    if (this.drawerOpen()) this.closeDrawer();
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
    this.api.get<any>('/api/products?active=true&sellable=true&size=200').subscribe({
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

  openGroupDrawer(group?: ModifierGroup) {
    this.drawerMode.set('group');
    this.groupForm.set(
      group
        ? {
            id: group.id,
            nameEn: group.nameEn,
            nameKm: group.nameKm,
            required: group.required,
            multiSelect: group.multiSelect,
            active: group.active,
            displayOrder: group.displayOrder,
          }
        : this.emptyGroupForm()
    );
    this.drawerOpen.set(true);
  }

  openOptionDrawer(option?: ModifierOption) {
    if (!this.selectedGroup()) return;
    this.drawerMode.set('option');
    this.optionForm.set(
      option
        ? {
            id: option.id,
            nameEn: option.nameEn,
            nameKm: option.nameKm,
            priceDelta: Number(option.priceDelta) || 0,
            active: option.active,
            displayOrder: option.displayOrder,
          }
        : this.emptyOptionForm()
    );
    this.drawerOpen.set(true);
  }

  closeDrawer() {
    this.drawerOpen.set(false);
  }

  updateGroupForm(field: keyof ModifierGroupForm, value: any) {
    this.groupForm.set({ ...this.groupForm(), [field]: value });
  }

  updateOptionForm(field: keyof ModifierOptionForm, value: any) {
    this.optionForm.set({ ...this.optionForm(), [field]: value });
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
      : this.api.post(`/api/modifiers/groups`, request);
    action.subscribe({
      next: (res: any) => {
        this.toast.success(payload.id ? 'Group updated' : 'Group created');
        this.closeDrawer();
        this.loadGroups();
        if (res?.id) this.selectGroup(res);
      },
      error: (err: any) => this.toast.error(err.error?.message || 'Failed to save group'),
      complete: () => this.loading.set(false),
    });
  }

  deleteGroup(group: ModifierGroup) {
    this.deleteConfirmGroup.set(group);
  }

  confirmDeleteGroup() {
    const group = this.deleteConfirmGroup();
    if (!group) return;
    this.deleteConfirmGroup.set(null);
    this.api.delete(`/api/modifiers/groups/${group.id}`).subscribe({
      next: () => {
        this.toast.success('Group deleted');
        this.selectedGroup.set(null);
        this.loadGroups();
      },
      error: (err: any) => this.toast.error(err.error?.message || 'Failed to delete group'),
    });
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
        this.closeDrawer();
        this.loadGroups();
      },
      error: (err: any) => this.toast.error(err.error?.message || 'Failed to save option'),
      complete: () => this.loading.set(false),
    });
  }

  deleteOption(option: ModifierOption) {
    this.deleteConfirmOption.set(option);
  }

  confirmDeleteOption() {
    const option = this.deleteConfirmOption();
    if (!option) return;
    this.deleteConfirmOption.set(null);
    this.api.delete(`/api/modifiers/options/${option.id}`).subscribe({
      next: () => {
        this.toast.success('Option deleted');
        this.loadGroups();
      },
      error: (err: any) => this.toast.error(err.error?.message || 'Failed to delete option'),
    });
  }
}
