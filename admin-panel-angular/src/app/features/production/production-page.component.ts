import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';

interface RecipeLineRow {
  id?: number;
  componentProductId: number | null;
  componentProductNameEn?: string;
  componentQuantity: number;
  componentStockUnitCode?: string | null;
}
interface RecipeRow {
  id: number;
  name: string;
  outputProductId: number;
  outputProductNameEn: string;
  outputQuantity: number;
  active: boolean;
  notes: string | null;
  lines: RecipeLineRow[];
}
interface OrderLineRow {
  id: number;
  componentProductId: number;
  componentProductNameEn: string;
  plannedQuantity: number;
  consumedQuantity: number;
}
interface OrderRow {
  id: number;
  orderNumber: string | null;
  recipeId: number;
  recipeName: string;
  storeId: number;
  storeName: string;
  status: string;
  plannedQuantity: number;
  producedQuantity: number;
  wasteQuantity: number;
  yieldPercent: number | null;
  createdBy: string | null;
  postedAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  notes: string | null;
  lines: OrderLineRow[];
}
interface StoreOption {
  id: number;
  name: string;
}
interface TrackedProduct {
  id: number;
  nameEn: string;
  stockUnitCode?: string;
}
interface ComponentAvailability {
  productId: number;
  productNameEn: string;
  stockUnitCode: string | null;
  required: number;
  onHand: number;
  sufficient: boolean;
}

type Tab = 'RECIPES' | 'ORDERS';

@Component({
  selector: 'app-production-page',
  imports: [CommonModule, FormsModule, IconComponent],
  styles: [
    `
      .quick-step-card {
        display: grid;
        gap: 0.4rem;
        min-height: 100%;
      }

      .quick-step-label {
        color: #35574d;
        font-size: 0.76rem;
        font-weight: 800;
        letter-spacing: 0.14em;
        text-transform: uppercase;
      }

      .quick-step-title {
        color: #112f28;
        font-size: 1rem;
        font-weight: 800;
      }

      .quick-step-copy {
        color: #6b7f78;
        font-size: 0.9rem;
        line-height: 1.5;
      }
    `,
  ],
  template: `
    <div class="pos-page animate-slideUp">
      <!-- Header -->
      <div class="pos-section">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="pos-label">
              <app-icon name="precision_manufacturing" size="1.2rem" ariaHidden="true"></app-icon>
              Production
            </div>
            <div class="pos-heading">Assembly / Production</div>
            <div class="pos-subtitle">
              Simple flow: create recipe, check stock, start batch, finish batch, and increase
              finished goods.
            </div>
          </div>
          <button class="pos-secondary-button" (click)="loadAll()">
            <app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon> Refresh
          </button>
        </div>
      </div>

      <div class="grid gap-4 md:grid-cols-4">
        <div class="pos-section quick-step-card">
          <div class="quick-step-label">Step 1</div>
          <div class="quick-step-title">Create recipe</div>
          <div class="quick-step-copy">Tell the system what items you need for one batch.</div>
        </div>
        <div class="pos-section quick-step-card">
          <div class="quick-step-label">Step 2</div>
          <div class="quick-step-title">Check stock</div>
          <div class="quick-step-copy">Make sure ingredients are enough before starting.</div>
        </div>
        <div class="pos-section quick-step-card">
          <div class="quick-step-label">Step 3</div>
          <div class="quick-step-title">Start batch</div>
          <div class="quick-step-copy">Ingredients go down from stock.</div>
        </div>
        <div class="pos-section quick-step-card">
          <div class="quick-step-label">Step 4</div>
          <div class="quick-step-title">Finish batch</div>
          <div class="quick-step-copy">Finished product goes up into stock.</div>
        </div>
      </div>

      <!-- Stats -->
      <div class="grid gap-4 md:grid-cols-4">
        <div class="pos-section">
          <div class="text-xs text-slate-500">Active Recipes</div>
          <div class="text-2xl font-semibold text-slate-900">{{ activeRecipes() }}</div>
          <div class="text-xs text-slate-400">Bill-of-materials defined</div>
        </div>
        <div class="pos-section">
          <div class="text-xs text-slate-500">Production Orders</div>
          <div class="text-2xl font-semibold text-slate-900">{{ orders().length }}</div>
          <div class="text-xs text-slate-400">Posted batches</div>
        </div>
        <div class="pos-section">
          <div class="text-xs text-slate-500">Produced Output</div>
          <div class="text-2xl font-semibold text-slate-900">
            {{ totalProduced() | number: '1.0-2' }}
          </div>
          <div class="text-xs text-slate-400">Finished goods qty</div>
        </div>
        <div class="pos-section">
          <div class="text-xs text-slate-500">Waste Posted</div>
          <div class="text-2xl font-semibold text-slate-900">
            {{ totalWaste() | number: '1.0-2' }}
          </div>
          <div class="text-xs text-slate-400">Scrap and loss</div>
        </div>
      </div>

      <!-- Tab bar -->
      <div class="pos-section">
        <div class="flex gap-2 border-b border-slate-200 pb-0">
          <button
            class="px-4 py-2 text-sm font-medium border-b-2 transition-colors"
            [ngClass]="
              tab() === 'RECIPES'
                ? 'border-indigo-600 text-indigo-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            "
            (click)="tab.set('RECIPES')"
          >
            <app-icon name="menu_book" size="1rem" ariaHidden="true"></app-icon>
            Recipes
            <span class="ml-1.5 rounded-full bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">{{
              recipes().length
            }}</span>
          </button>
          <button
            class="px-4 py-2 text-sm font-medium border-b-2 transition-colors"
            [ngClass]="
              tab() === 'ORDERS'
                ? 'border-indigo-600 text-indigo-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            "
            (click)="tab.set('ORDERS')"
          >
            <app-icon name="receipt_long" size="1rem" ariaHidden="true"></app-icon>
            Production Orders
            <span class="ml-1.5 rounded-full bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">{{
              orders().length
            }}</span>
          </button>
        </div>
      </div>

      <!-- ===== RECIPES TAB ===== -->
      @if (tab() === 'RECIPES') {
        <!-- Recipe form -->
        <div class="pos-section">
          <div class="flex items-center justify-between gap-4">
            <div>
              <div class="pos-label">
                {{ editingRecipeId() ? 'Edit Recipe' : 'Step 1: New Recipe' }}
              </div>
              <div class="text-lg font-semibold text-slate-900">
                {{ editingRecipeId() ? 'Update bill of materials' : 'Create bill of materials' }}
              </div>
            </div>
            <button class="pos-secondary-button" (click)="resetRecipeForm()">
              <app-icon name="close" size="1rem" ariaHidden="true"></app-icon>
              {{ editingRecipeId() ? 'Cancel Edit' : 'Reset' }}
            </button>
          </div>
          <div class="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <label class="pos-label">Recipe Name</label>
              <input
                class="pos-input"
                [(ngModel)]="recipeForm.name"
                placeholder="e.g. Fresh Baguette, Chicken Stock"
              />
            </div>
            <div>
              <label class="pos-label">Output Product</label>
              <select
                class="pos-input"
                [(ngModel)]="recipeForm.outputProductId"
                [disabled]="!!editingRecipeId()"
              >
                <option [ngValue]="null" disabled>Select output product</option>
                @for (p of trackedProducts(); track p) {
                  <option [ngValue]="p.id">
                    {{ p.nameEn }} {{ p.stockUnitCode ? '• ' + p.stockUnitCode : '' }}
                  </option>
                }
              </select>
              @if (!!editingRecipeId()) {
                <p class="mt-1 text-xs text-slate-400">
                  Output product cannot be changed after creation.
                </p>
              }
            </div>
          </div>
          <div class="mt-3 grid gap-4 md:grid-cols-2">
            <div>
              <label class="pos-label">Output Quantity (per batch)</label>
              <input
                class="pos-input"
                type="number"
                min="0.001"
                step="0.001"
                [(ngModel)]="recipeForm.outputQuantity"
                placeholder="e.g. 10"
              />
            </div>
            <div>
              <label class="pos-label">Notes</label>
              <input
                class="pos-input"
                [(ngModel)]="recipeForm.notes"
                placeholder="Optional production notes"
              />
            </div>
          </div>
          <!-- Components -->
          <div class="mt-5">
            <div class="flex items-center justify-between">
              <div class="pos-label !mb-0">Ingredients / Components</div>
              <button
                class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                (click)="addRecipeLine()"
              >
                <app-icon name="add" size="0.9rem" ariaHidden="true"></app-icon> Add Ingredient
              </button>
            </div>
            <div class="mt-3 grid gap-2">
              @for (line of recipeForm.lines; track line; let i = $index) {
                <div
                  class="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 lg:grid-cols-[1.4fr_0.6fr_auto]"
                >
                  <select
                    class="pos-input"
                    [ngModel]="line.componentProductId"
                    (ngModelChange)="updateRecipeLine(i, 'componentProductId', $event)"
                  >
                    <option [ngValue]="null" disabled>Select ingredient</option>
                    @for (p of trackedProducts(); track p) {
                      <option [ngValue]="p.id">
                        {{ p.nameEn }} {{ p.stockUnitCode ? '• ' + p.stockUnitCode : '' }}
                      </option>
                    }
                  </select>
                  <input
                    class="pos-input"
                    type="number"
                    min="0.001"
                    step="0.001"
                    [ngModel]="line.componentQuantity"
                    (ngModelChange)="updateRecipeLine(i, 'componentQuantity', $event)"
                    placeholder="Qty"
                  />
                  <button
                    class="pos-secondary-button min-h-0 px-3 py-2 text-xs"
                    (click)="removeRecipeLine(i)"
                  >
                    <app-icon name="delete_outline" size="1rem" ariaHidden="true"></app-icon>
                  </button>
                </div>
              }
            </div>
            @if (recipeForm.lines.length === 0) {
              <div
                class="mt-3 rounded-xl border border-dashed border-slate-300 px-4 py-4 text-center text-sm text-slate-400"
              >
                No ingredients added. Click "Add Ingredient" to start.
              </div>
            }
          </div>
          <div class="mt-4 flex items-center gap-3">
            <button
              class="pos-button"
              (click)="saveRecipe()"
              [disabled]="
                !recipeForm.name || !recipeForm.outputProductId || recipeForm.lines.length === 0
              "
            >
              <app-icon name="save" size="1rem" ariaHidden="true"></app-icon>
              {{ editingRecipeId() ? 'Update Recipe' : 'Save Recipe' }}
            </button>
          </div>
        </div>
        <!-- Recipes table -->
        <div class="pos-section">
          <div class="flex items-center justify-between gap-4">
            <div>
              <div class="pos-label">Saved Recipes</div>
              <div class="text-lg font-semibold text-slate-900">Bill of materials</div>
            </div>
            <div class="pos-tag">{{ recipes().length }} recipes</div>
          </div>
          <div class="mt-4 overflow-x-auto rounded-2xl border border-slate-200">
            <table class="min-w-full divide-y divide-slate-200 text-sm">
              <thead class="bg-slate-50">
                <tr>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">Recipe Name</th>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">Output Product</th>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">Output Qty</th>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">Ingredients</th>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">Status</th>
                  <th class="px-4 py-3 text-right font-semibold text-slate-600">Actions</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 bg-white">
                @for (recipe of recipes(); track recipe) {
                  <tr
                    class="align-middle hover:bg-slate-50"
                    [ngClass]="!recipe.active ? 'opacity-50' : ''"
                  >
                    <td class="px-4 py-3 font-medium text-slate-900">{{ recipe.name }}</td>
                    <td class="px-4 py-3 text-slate-600">{{ recipe.outputProductNameEn }}</td>
                    <td class="px-4 py-3 text-slate-600">
                      {{ recipe.outputQuantity | number: '1.0-4' }}
                    </td>
                    <td class="px-4 py-3">
                      @for (line of recipe.lines; track line) {
                        <div class="text-xs text-slate-500">
                          {{ line.componentProductNameEn }}
                          <span class="font-semibold text-slate-700"
                            >× {{ line.componentQuantity | number: '1.0-4' }}</span
                          >
                          @if (line.componentStockUnitCode) {
                            <span class="text-slate-400"> {{ line.componentStockUnitCode }}</span>
                          }
                        </div>
                      }
                      @if (!recipe.lines?.length) {
                        <span class="text-xs text-slate-400">—</span>
                      }
                    </td>
                    <td class="px-4 py-3">
                      <span
                        class="pos-pill"
                        [ngClass]="recipe.active ? 'pos-pill-success' : 'pos-pill-muted'"
                      >
                        {{ recipe.active ? 'Active' : 'Inactive' }}
                      </span>
                    </td>
                    <td class="px-4 py-3">
                      <div class="flex justify-end gap-2">
                        <button
                          class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs"
                          (click)="startEditRecipe(recipe)"
                        >
                          Edit
                        </button>
                        @if (recipe.active) {
                          <button
                            class="pos-secondary-button min-h-0 px-3 py-1.5 text-xs text-rose-600"
                            (click)="deactivateRecipe(recipe.id)"
                          >
                            Deactivate
                          </button>
                        }
                      </div>
                    </td>
                  </tr>
                }
                @if (!recipes().length) {
                  <tr>
                    <td colspan="6" class="px-4 py-8 text-center text-sm text-slate-400">
                      No recipes yet. Create your first bill of materials above.
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      <!-- ===== ORDERS TAB ===== -->
      @if (tab() === 'ORDERS') {
        <!-- Order form -->
        <div class="pos-section">
          <div class="flex items-center justify-between gap-4">
            <div>
              <div class="pos-label">Step 2: New Batch</div>
              <div class="text-lg font-semibold text-slate-900">
                Create a draft production batch
              </div>
            </div>
            <button class="pos-secondary-button" (click)="resetOrderForm()">
              <app-icon name="close" size="1rem" ariaHidden="true"></app-icon> Reset
            </button>
          </div>
          <div class="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <label class="pos-label">Recipe</label>
              <select
                class="pos-input"
                [(ngModel)]="orderForm.recipeId"
                (ngModelChange)="onRecipeChange()"
              >
                <option [ngValue]="null" disabled>Select recipe</option>
                @for (r of activeRecipeList(); track r) {
                  <option [ngValue]="r.id">{{ r.name }} — {{ r.outputProductNameEn }}</option>
                }
              </select>
            </div>
            <div>
              <label class="pos-label">Store</label>
              <select
                class="pos-input"
                [(ngModel)]="orderForm.storeId"
                (ngModelChange)="clearAvailability()"
              >
                @for (s of stores(); track s) {
                  <option [ngValue]="s.id">{{ s.name }}</option>
                }
              </select>
            </div>
          </div>
          <div class="mt-3 grid gap-4 md:grid-cols-2">
            <div>
              <label class="pos-label">Planned Qty</label>
              <input
                class="pos-input"
                type="number"
                min="0.001"
                step="0.001"
                [(ngModel)]="orderForm.plannedQuantity"
                (ngModelChange)="clearAvailability()"
              />
            </div>
          </div>
          <div class="mt-3">
            <label class="pos-label">Notes</label>
            <input
              class="pos-input"
              [(ngModel)]="orderForm.notes"
              placeholder="e.g. Morning batch, batch #12"
            />
          </div>
          <!-- Availability check -->
          <div class="mt-5">
            <div class="flex items-center gap-3">
              <button
                class="pos-secondary-button"
                (click)="checkAvailability()"
                [disabled]="!orderForm.recipeId || !orderForm.storeId || checkingAvail()"
              >
                <app-icon name="inventory_2" size="1rem" ariaHidden="true"></app-icon>
                {{ checkingAvail() ? 'Checking...' : 'Check Availability' }}
              </button>
              <span class="text-xs text-slate-500"
                >Check ingredients before saving and starting the batch.</span
              >
            </div>
            <!-- Availability result table -->
            @if (availResult() !== null) {
              <div class="mt-3">
                <div class="mb-2 flex items-center gap-2">
                  <app-icon
                    [name]="availResult()!.available ? 'check_circle' : 'cancel'"
                    size="1.1rem"
                    ariaHidden="true"
                    [ngClass]="availResult()!.available ? 'text-emerald-600' : 'text-rose-600'"
                  >
                  </app-icon>
                  <span
                    class="text-sm font-medium"
                    [ngClass]="availResult()!.available ? 'text-emerald-700' : 'text-rose-700'"
                  >
                    {{
                      availResult()!.available
                        ? 'All ingredients available'
                        : 'Insufficient stock for some ingredients'
                    }}
                  </span>
                </div>
                <div class="overflow-x-auto rounded-xl border border-slate-200">
                  <table class="min-w-full divide-y divide-slate-200 text-xs">
                    <thead class="bg-slate-50">
                      <tr>
                        <th class="px-3 py-2 text-left font-semibold text-slate-600">Ingredient</th>
                        <th class="px-3 py-2 text-right font-semibold text-slate-600">Required</th>
                        <th class="px-3 py-2 text-right font-semibold text-slate-600">On Hand</th>
                        <th class="px-3 py-2 text-right font-semibold text-slate-600">Shortage</th>
                        <th class="px-3 py-2 text-center font-semibold text-slate-600">Status</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100 bg-white">
                      @for (c of availResult()!.components; track c) {
                        <tr [ngClass]="c.sufficient ? '' : 'bg-rose-50'">
                          <td class="px-3 py-2 text-slate-700">
                            {{ c.productNameEn }}
                            @if (c.stockUnitCode) {
                              <span class="text-slate-400"> ({{ c.stockUnitCode }})</span>
                            }
                          </td>
                          <td class="px-3 py-2 text-right text-slate-700">
                            {{ c.required | number: '1.0-4' }}
                          </td>
                          <td class="px-3 py-2 text-right text-slate-700">
                            {{ c.onHand | number: '1.0-4' }}
                          </td>
                          <td class="px-3 py-2 text-right">
                            @if (!c.sufficient) {
                              <span class="font-semibold text-rose-700">
                                -{{ c.required - c.onHand | number: '1.0-4' }}
                              </span>
                            }
                            @if (c.sufficient) {
                              <span class="text-slate-400">—</span>
                            }
                          </td>
                          <td class="px-3 py-2 text-center">
                            <span
                              [ngClass]="
                                c.sufficient
                                  ? 'pos-pill pos-pill-success'
                                  : 'pos-pill pos-pill-danger'
                              "
                            >
                              {{ c.sufficient ? 'OK' : 'Short' }}
                            </span>
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              </div>
            }
          </div>
          <div class="mt-4 flex items-center gap-3">
            <button
              class="pos-button"
              (click)="saveOrder()"
              [disabled]="
                !orderForm.recipeId || !orderForm.storeId || orderForm.plannedQuantity <= 0
              "
            >
              <app-icon name="add_circle" size="1rem" ariaHidden="true"></app-icon> Save Draft
            </button>
            <span class="text-xs text-slate-400">
              Creates a draft batch. Use Start below to consume ingredients.
            </span>
          </div>
        </div>
        <!-- Orders table -->
        <div class="pos-section">
          <div class="flex items-center justify-between gap-4">
            <div>
              <div class="pos-label">Step 3 and 4</div>
              <div class="text-lg font-semibold text-slate-900">Batch lifecycle</div>
            </div>
            <div class="pos-tag">{{ orders().length }} orders</div>
          </div>
          <div class="mt-4 overflow-x-auto rounded-2xl border border-slate-200">
            <table class="min-w-full divide-y divide-slate-200 text-sm">
              <thead class="bg-slate-50">
                <tr>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">MO #</th>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">Recipe</th>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">Store</th>
                  <th class="px-4 py-3 text-right font-semibold text-slate-600">Planned</th>
                  <th class="px-4 py-3 text-right font-semibold text-slate-600">Produced</th>
                  <th class="px-4 py-3 text-right font-semibold text-slate-600">Waste</th>
                  <th class="px-4 py-3 text-right font-semibold text-slate-600">Yield %</th>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">By</th>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">Date</th>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">Status</th>
                  <th class="px-4 py-3 text-left font-semibold text-slate-600">Actions</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 bg-white">
                @for (order of orders(); track order) {
                  <tr class="align-middle hover:bg-slate-50">
                    <td class="px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                      {{ order.orderNumber || 'MO-' + order.id }}
                    </td>
                    <td class="px-4 py-3">
                      <div class="font-medium text-slate-900">{{ order.recipeName }}</div>
                      @if (order.notes) {
                        <div class="text-xs text-slate-400">{{ order.notes }}</div>
                      }
                    </td>
                    <td class="px-4 py-3 text-slate-600">{{ order.storeName }}</td>
                    <td class="px-4 py-3 text-right text-slate-600">
                      {{ order.plannedQuantity | number: '1.0-2' }}
                    </td>
                    <td class="px-4 py-3 text-right font-medium text-slate-900">
                      {{
                        order.producedQuantity > 0
                          ? (order.producedQuantity | number: '1.0-2')
                          : '—'
                      }}
                    </td>
                    <td class="px-4 py-3 text-right text-slate-500">
                      @if (order.producedQuantity > 0) {
                        {{ order.wasteQuantity | number: '1.0-2' }}
                        <span class="text-xs text-slate-400">
                          ({{ wastePercent(order) | number: '1.0-1' }}%)
                        </span>
                      }
                      @if (order.producedQuantity <= 0) {
                        <span class="text-slate-300">—</span>
                      }
                    </td>
                    <td class="px-4 py-3 text-right">
                      <span
                        class="rounded-full px-2 py-0.5 text-xs font-semibold"
                        [ngClass]="yieldClass(order.yieldPercent)"
                      >
                        {{
                          order.yieldPercent != null
                            ? (order.yieldPercent | number: '1.0-1') + '%'
                            : '—'
                        }}
                      </span>
                    </td>
                    <td class="px-4 py-3 text-xs text-slate-500">{{ order.createdBy || '—' }}</td>
                    <td class="px-4 py-3 text-xs text-slate-500">
                      {{
                        order.completedAt || order.startedAt || order.postedAt
                          ? (order.completedAt || order.startedAt || order.postedAt
                            | date: 'd MMM y, HH:mm')
                          : '—'
                      }}
                    </td>
                    <td class="px-4 py-3">
                      <span [ngClass]="statusClass(order.status)">{{ order.status }}</span>
                    </td>
                    <td class="px-4 py-3">
                      @if (order.status === 'DRAFT') {
                        <div class="flex items-center gap-2">
                          <button
                            class="pos-secondary-button !py-1 !px-2 text-xs"
                            (click)="startOrder(order.id)"
                          >
                            <app-icon name="play_arrow" size="0.9rem" ariaHidden="true"></app-icon>
                            Start
                          </button>
                          <button
                            class="pos-danger-button !py-1 !px-2 text-xs"
                            (click)="cancelOrder(order.id)"
                          >
                            Cancel
                          </button>
                        </div>
                      }
                      @if (order.status === 'IN_PROGRESS') {
                        <div class="flex items-center gap-2">
                          <button
                            class="pos-button !py-1 !px-2 text-xs"
                            (click)="openCompleteModal(order)"
                          >
                            <app-icon
                              name="check_circle"
                              size="0.9rem"
                              ariaHidden="true"
                            ></app-icon>
                            Complete
                          </button>
                          <button
                            class="pos-danger-button !py-1 !px-2 text-xs"
                            (click)="cancelOrder(order.id)"
                          >
                            Cancel
                          </button>
                        </div>
                      }
                      @if (order.status !== 'DRAFT' && order.status !== 'IN_PROGRESS') {
                        <span class="text-slate-300 text-xs">—</span>
                      }
                    </td>
                  </tr>
                }
                @if (!orders().length) {
                  <tr>
                    <td colspan="11" class="px-4 py-8 text-center text-sm text-slate-400">
                      No production batches yet. Create your first draft above.
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      <!-- Complete Order Modal -->
      @if (completingOrderId() !== null) {
        <div
          class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
        >
          <div class="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div class="mb-4 flex items-center justify-between">
              <div class="text-lg font-semibold text-slate-900">Finish Batch</div>
              <button
                class="text-slate-400 hover:text-slate-600"
                (click)="completingOrderId.set(null)"
              >
                <app-icon name="close" size="1.25rem" ariaHidden="true"></app-icon>
              </button>
            </div>
            <div class="grid gap-4">
              <div>
                <label class="pos-label">Produced Qty <span class="text-rose-500">*</span></label>
                <input
                  class="pos-input"
                  type="number"
                  min="0.001"
                  step="0.001"
                  [(ngModel)]="completeForm.producedQuantity"
                />
              </div>
              <div>
                <label class="pos-label">Waste Qty</label>
                <input
                  class="pos-input"
                  type="number"
                  min="0"
                  step="0.001"
                  [(ngModel)]="completeForm.wasteQuantity"
                />
              </div>
              <div>
                <label class="pos-label">Notes</label>
                <input
                  class="pos-input"
                  [(ngModel)]="completeForm.notes"
                  placeholder="Optional completion notes"
                />
              </div>
            </div>
            <div class="mt-5 flex gap-3">
              <button
                class="pos-button flex-1"
                (click)="submitComplete()"
                [disabled]="completeForm.producedQuantity <= 0"
              >
                <app-icon name="check_circle" size="1rem" ariaHidden="true"></app-icon> Confirm
                Finish
              </button>
              <button class="pos-secondary-button" (click)="completingOrderId.set(null)">
                Cancel
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class ProductionPageComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);

  tab = signal<Tab>('RECIPES');

  recipes = signal<RecipeRow[]>([]);
  orders = signal<OrderRow[]>([]);
  trackedProducts = signal<TrackedProduct[]>([]);
  stores = signal<StoreOption[]>([]);

  // Computed stats
  activeRecipes = computed(() => this.recipes().filter(r => r.active).length);
  totalProduced = computed(() =>
    this.orders().reduce((s, o) => s + Number(o.producedQuantity || 0), 0)
  );
  totalWaste = computed(() => this.orders().reduce((s, o) => s + Number(o.wasteQuantity || 0), 0));
  activeRecipeList = computed(() => this.recipes().filter(r => r.active));

  // Availability
  availResult = signal<{ available: boolean; components: ComponentAvailability[] } | null>(null);
  checkingAvail = signal(false);

  // Edit mode
  editingRecipeId = signal<number | null>(null);

  // Forms
  recipeForm: {
    name: string;
    outputProductId: number | null;
    outputQuantity: number;
    notes: string;
    lines: { componentProductId: number | null; componentQuantity: number }[];
  } = { name: '', outputProductId: null, outputQuantity: 1, notes: '', lines: [] };

  orderForm: {
    recipeId: number | null;
    storeId: number;
    plannedQuantity: number;
    notes: string;
  } = { recipeId: null, storeId: 1, plannedQuantity: 1, notes: '' };

  completingOrderId = signal<number | null>(null);
  completeForm: { producedQuantity: number; wasteQuantity: number; notes: string } = {
    producedQuantity: 1,
    wasteQuantity: 0,
    notes: '',
  };

  constructor() {
    this.loadAll();
  }

  loadAll(): void {
    this.api
      .get<TrackedProduct[]>('/api/products/inventory-catalog')
      .subscribe({ next: res => this.trackedProducts.set(res || []) });
    this.api.get<StoreOption[]>('/api/stores').subscribe({
      next: res => {
        const stores = res?.length ? res : [{ id: 1, name: 'Main Store' }];
        this.stores.set(stores);
        if (!this.orderForm.storeId && stores.length) this.orderForm.storeId = stores[0].id;
      },
    });
    this.api
      .get<RecipeRow[]>('/api/production/recipes')
      .subscribe({ next: res => this.recipes.set(res || []) });
    this.api
      .get<OrderRow[]>('/api/production/orders')
      .subscribe({ next: res => this.orders.set(res || []) });
  }

  // -------------------------------------------------------------------------
  // Recipe form
  // -------------------------------------------------------------------------

  resetRecipeForm(): void {
    this.editingRecipeId.set(null);
    this.recipeForm = { name: '', outputProductId: null, outputQuantity: 1, notes: '', lines: [] };
  }

  startEditRecipe(recipe: RecipeRow): void {
    this.editingRecipeId.set(recipe.id);
    this.recipeForm = {
      name: recipe.name,
      outputProductId: recipe.outputProductId,
      outputQuantity: recipe.outputQuantity,
      notes: recipe.notes ?? '',
      lines: recipe.lines.map(l => ({
        componentProductId: l.componentProductId,
        componentQuantity: l.componentQuantity,
      })),
    };
    this.tab.set('RECIPES');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  addRecipeLine(): void {
    this.recipeForm.lines = [
      ...this.recipeForm.lines,
      { componentProductId: null, componentQuantity: 1 },
    ];
  }

  removeRecipeLine(index: number): void {
    this.recipeForm.lines = this.recipeForm.lines.filter((_, i) => i !== index);
  }

  updateRecipeLine(index: number, field: string, value: unknown): void {
    this.recipeForm.lines = this.recipeForm.lines.map((line, i) => {
      if (i !== index) return line;
      if (field === 'componentProductId')
        return { ...line, componentProductId: this.toNullableNumber(value) };
      if (field === 'componentQuantity')
        return { ...line, componentQuantity: this.toNumber(value) };
      return line;
    });
  }

  saveRecipe(): void {
    const editId = this.editingRecipeId();
    const payload = {
      name: this.recipeForm.name.trim(),
      outputProductId: Number(this.recipeForm.outputProductId),
      outputQuantity: Number(this.recipeForm.outputQuantity),
      active: true,
      notes: this.recipeForm.notes || null,
      lines: this.recipeForm.lines
        .filter(l => l.componentProductId)
        .map(l => ({
          componentProductId: Number(l.componentProductId),
          componentQuantity: Number(l.componentQuantity),
        })),
    };
    if (editId) {
      this.api.put(`/api/production/recipes/${editId}`, payload).subscribe({
        next: () => {
          this.toast.success('Recipe updated');
          this.resetRecipeForm();
          this.loadAll();
        },
        error: err => this.toast.error(err.error?.message || 'Failed to update recipe'),
      });
    } else {
      this.api.post('/api/production/recipes', payload).subscribe({
        next: () => {
          this.toast.success('Recipe saved');
          this.resetRecipeForm();
          this.loadAll();
        },
        error: err => this.toast.error(err.error?.message || 'Failed to save recipe'),
      });
    }
  }

  deactivateRecipe(id: number): void {
    this.api.delete(`/api/production/recipes/${id}`).subscribe({
      next: () => {
        this.toast.success('Recipe deactivated');
        this.loadAll();
      },
      error: err => this.toast.error(err.error?.message || 'Failed to deactivate recipe'),
    });
  }

  // -------------------------------------------------------------------------
  // Order form
  // -------------------------------------------------------------------------

  resetOrderForm(): void {
    this.orderForm = {
      recipeId: null,
      storeId: this.stores()[0]?.id ?? 1,
      plannedQuantity: 1,
      notes: '',
    };
    this.availResult.set(null);
  }

  onRecipeChange(): void {
    this.clearAvailability();
  }

  clearAvailability(): void {
    this.availResult.set(null);
  }

  checkAvailability(): void {
    if (!this.orderForm.recipeId || !this.orderForm.storeId) return;
    this.checkingAvail.set(true);
    this.api
      .post<{ available: boolean; components: ComponentAvailability[] }>(
        '/api/production/orders/check-availability',
        {
          recipeId: Number(this.orderForm.recipeId),
          storeId: Number(this.orderForm.storeId),
          producedQuantity: Number(this.orderForm.plannedQuantity),
        }
      )
      .subscribe({
        next: res => {
          this.availResult.set(res);
          this.checkingAvail.set(false);
        },
        error: err => {
          this.toast.error(err.error?.message || 'Availability check failed');
          this.checkingAvail.set(false);
        },
      });
  }

  saveOrder(): void {
    this.api
      .post('/api/production/orders', {
        recipeId: Number(this.orderForm.recipeId),
        storeId: Number(this.orderForm.storeId),
        plannedQuantity: Number(this.orderForm.plannedQuantity),
        notes: this.orderForm.notes || null,
      })
      .subscribe({
        next: () => {
          this.toast.success('Draft batch created');
          this.resetOrderForm();
          this.loadAll();
        },
        error: err => this.toast.error(err.error?.message || 'Failed to create draft'),
      });
  }

  startOrder(id: number): void {
    this.api.post(`/api/production/orders/${id}/start`, {}).subscribe({
      next: () => {
        this.toast.success('Batch started — ingredients deducted');
        this.loadAll();
      },
      error: err => this.toast.error(err.error?.message || 'Failed to start order'),
    });
  }

  openCompleteModal(order: OrderRow): void {
    this.completeForm = { producedQuantity: order.plannedQuantity, wasteQuantity: 0, notes: '' };
    this.completingOrderId.set(order.id);
  }

  submitComplete(): void {
    const id = this.completingOrderId();
    if (!id) return;
    this.api
      .post(`/api/production/orders/${id}/complete`, {
        producedQuantity: Number(this.completeForm.producedQuantity),
        wasteQuantity: Number(this.completeForm.wasteQuantity || 0),
        notes: this.completeForm.notes || null,
      })
      .subscribe({
        next: () => {
          this.toast.success('Batch completed');
          this.completingOrderId.set(null);
          this.loadAll();
        },
        error: err => this.toast.error(err.error?.message || 'Failed to complete order'),
      });
  }

  cancelOrder(id: number): void {
    this.api.post(`/api/production/orders/${id}/cancel`, {}).subscribe({
      next: () => {
        this.toast.success('Order cancelled');
        this.loadAll();
      },
      error: err => this.toast.error(err.error?.message || 'Failed to cancel order'),
    });
  }

  // -------------------------------------------------------------------------
  // Template helpers
  // -------------------------------------------------------------------------

  statusClass(status: string): string {
    const base = 'pos-pill ';
    switch (status) {
      case 'DRAFT':
        return base + 'bg-slate-100 text-slate-600';
      case 'IN_PROGRESS':
        return base + 'bg-blue-100 text-blue-700';
      case 'COMPLETED':
        return base + 'pos-pill-success';
      case 'CANCELLED':
        return base + 'pos-pill-danger';
      default:
        return base + 'bg-slate-100 text-slate-500';
    }
  }

  yieldClass(yieldPercent: number | null): string {
    if (yieldPercent == null) return 'bg-slate-100 text-slate-500';
    if (yieldPercent >= 95) return 'bg-emerald-100 text-emerald-700';
    if (yieldPercent >= 80) return 'bg-amber-100 text-amber-700';
    return 'bg-rose-100 text-rose-700';
  }

  wastePercent(order: OrderRow): number {
    if (!order.producedQuantity) return 0;
    return (Number(order.wasteQuantity) / Number(order.producedQuantity)) * 100;
  }

  private toNumber(value: unknown): number {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
  }

  private toNullableNumber(value: unknown): number | null {
    if (value === '' || value === null || value === undefined) return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
}
