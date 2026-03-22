import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { CommonModule, DatePipe, NgClass, NgFor, NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { authSignal } from '../../core/auth/auth.store';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { CurrencyService } from '../../core/services/currency.service';

type TicketFilter = 'ALL' | 'RESTAURANT' | 'RETAIL' | 'MINE' | 'UNASSIGNED';
type TicketActionType = 'rename' | 'move' | 'merge' | 'split' | 'transfer' | 'delete';

interface HeldTicketItemProduct {
  id: number;
  sku?: string;
  barcode?: string;
  nameEn?: string;
  nameKm?: string;
  price?: number;
}

interface HeldTicketItem {
  id: string;
  qty: number;
  discount: number;
  unitPrice: number;
  note?: string;
  product: HeldTicketItemProduct;
}

interface HeldTicket {
  id: number;
  code: string;
  status: string;
  total: number;
  createdAt: string;
  updatedAt: string;
  items: HeldTicketItem[];
  tableName?: string | null;
  storeId?: string | null;
  terminalId?: string | null;
  shiftId?: number | null;
  cashierId?: number | null;
  displayName?: string | null;
  comment?: string | null;
  assignedEmployeeId?: number | null;
  predefinedTicketId?: number | null;
}

interface PredefinedTicket {
  id: number;
  storeId: string;
  terminalId?: string | null;
  name: string;
  sortOrder: number;
  active: boolean;
}

interface TicketActionState {
  type: TicketActionType;
  hold: HeldTicket;
}

@Component({
  selector: 'app-bills-page',
  standalone: true,
  imports: [CommonModule, FormsModule, NgFor, NgIf, NgClass, DatePipe, IconComponent],
  styles: [`
    .ticket-action-menu {
      position: absolute;
      right: 0;
      top: calc(100% + 0.45rem);
      z-index: 30;
      display: grid;
      gap: 0.2rem;
      min-width: 12rem;
      padding: 0.45rem;
      border-radius: 1rem;
      border: 1px solid rgba(39, 105, 92, 0.12);
      background: rgba(255, 255, 255, 0.98);
      box-shadow: 0 16px 34px rgba(20, 46, 38, 0.14);
    }

    .ticket-action-menu-item {
      width: 100%;
      text-align: left;
      border-radius: 0.8rem;
      padding: 0.72rem 0.85rem;
      font-weight: 700;
      color: #16362d;
    }

    .ticket-action-menu-item:hover {
      background: #eef6f2;
    }

    .ticket-action-menu-item-danger {
      color: #b91c1c;
    }
  `],
  template: `
    <div class="pos-page space-y-4">
      <section class="pos-section">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div class="pos-label">Unified queue</div>
            <div class="pos-heading">Open Tickets / Held Sales</div>
            <div class="pos-subtitle">Restaurant tickets and retail holds are managed from the same queue with quick cashier actions.</div>
          </div>
          <div class="rounded-2xl bg-emerald-50 px-4 py-3 text-right">
            <div class="text-xs font-semibold uppercase tracking-wide text-emerald-700">Visible tickets</div>
            <div class="text-2xl font-black text-emerald-900">{{ filteredHolds().length }}</div>
          </div>
        </div>

        <div class="mt-5 grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto]">
          <input
            class="pos-input"
            [(ngModel)]="query"
            placeholder="Search by ticket, table, comment, or code"
          />
          <div class="flex flex-wrap gap-2">
            <button
              *ngFor="let chip of filterChips"
              class="pos-secondary-button min-h-[40px] px-4"
              [ngClass]="activeFilter() === chip.id ? 'bg-emerald-600 text-white border-emerald-600' : ''"
              (click)="activeFilter.set(chip.id)"
            >
              {{ chip.label }}
            </button>
          </div>
        </div>
      </section>

      <section class="pos-section">
        <div class="grid gap-3">
          <article *ngFor="let hold of filteredHolds()" class="rounded-2xl border border-slate-200 bg-white px-4 py-4 shadow-sm">
            <div class="flex flex-wrap items-start justify-between gap-4">
              <div class="space-y-1">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="rounded-full px-2.5 py-1 text-xs font-bold"
                        [ngClass]="ticketMode(hold) === 'RESTAURANT' ? 'bg-amber-100 text-amber-800' : 'bg-sky-100 text-sky-800'">
                    {{ ticketMode(hold) }}
                  </span>
                  <span class="font-semibold text-slate-900">{{ ticketLabel(hold) }}</span>
                  <span class="text-xs text-slate-500">{{ hold.updatedAt | date:'MMM d, y • h:mm a' }}</span>
                </div>
                <div class="text-sm text-slate-600">
                  {{ hold.tableName ? 'Table ' + hold.tableName + ' • ' : '' }}
                  {{ hold.comment || 'No note' }}
                  <span *ngIf="hold.assignedEmployeeId"> • Staff #{{ hold.assignedEmployeeId }}</span>
                </div>
                <div class="text-xs text-slate-500">
                  {{ hold.items.length }} item{{ hold.items.length === 1 ? '' : 's' }}
                  <span *ngIf="hold.storeId"> • Store {{ hold.storeId }}</span>
                  <span *ngIf="hold.terminalId"> • Terminal {{ hold.terminalId }}</span>
                </div>
              </div>

              <div class="text-right">
                <div class="text-xs font-semibold uppercase tracking-wide text-slate-500">Amount</div>
                <div class="text-2xl font-black text-slate-900">{{ currencySymbol() }} {{ numberValue(hold.total).toFixed(2) }}</div>
              </div>
            </div>

            <div class="mt-4 flex items-center justify-between gap-3">
              <button class="pos-button" (click)="openHold(hold)">Resume</button>
              <div class="relative">
                <button class="pos-secondary-button min-h-[40px] px-3 ticket-action-trigger" [attr.data-ticket-id]="hold.id" (click)="toggleTicketActionMenu(hold.id)">
                  <app-icon name="more_vert" size="1rem" ariaHidden="true"></app-icon>
                  More Options
                </button>
                <div *ngIf="actionMenuTicketId() === hold.id" class="ticket-action-menu">
                  <button class="ticket-action-menu-item" (click)="openActionModal('rename', hold)">Rename</button>
                  <button class="ticket-action-menu-item" (click)="openActionModal('move', hold)">Move</button>
                  <button class="ticket-action-menu-item" (click)="openActionModal('merge', hold)">Merge</button>
                  <button class="ticket-action-menu-item" (click)="openActionModal('split', hold)">Split</button>
                  <button class="ticket-action-menu-item" (click)="openActionModal('transfer', hold)">Transfer</button>
                  <button class="ticket-action-menu-item ticket-action-menu-item-danger" (click)="openActionModal('delete', hold)">Delete</button>
                </div>
              </div>
            </div>
          </article>

          <div *ngIf="!filteredHolds().length" class="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center text-slate-500">
            No tickets match the current search and filter.
          </div>
        </div>
      </section>
    </div>

    <div *ngIf="actionModal()" class="pos-modal">
      <div class="pos-modal-card max-w-2xl">
        <div class="flex items-center justify-between gap-3">
          <div>
            <div class="pos-label">Ticket action</div>
            <div class="text-lg font-semibold text-slate-900">{{ actionModalTitle() }}</div>
            <div class="text-sm text-slate-500">{{ actionModal()!.hold.displayName || actionModal()!.hold.code }}</div>
          </div>
          <button class="pos-secondary-button min-h-[40px] px-3" (click)="closeActionModal()">Close</button>
        </div>

        <div class="mt-5 grid gap-4" *ngIf="actionModal() as modal">
          <div *ngIf="modal.type === 'rename'">
            <label class="pos-label">Ticket name</label>
            <input class="pos-input mt-2" [(ngModel)]="actionForm.name" placeholder="Table 1 • Family order" />
          </div>

          <div *ngIf="modal.type === 'move'">
            <label class="pos-label">Predefined ticket slot</label>
            <select class="pos-input mt-2" [(ngModel)]="actionForm.predefinedTicketId">
              <option *ngFor="let slot of availablePredefinedTickets(modal.hold)" [ngValue]="slot.id">{{ slot.name }} (#{{ slot.id }})</option>
            </select>
          </div>

          <div *ngIf="modal.type === 'merge'">
            <label class="pos-label">Target ticket</label>
            <select class="pos-input mt-2" [(ngModel)]="actionForm.targetTicketId">
              <option *ngFor="let candidate of mergeCandidates(modal.hold)" [ngValue]="candidate.id">
                {{ ticketLabel(candidate) }} • {{ currencySymbol() }} {{ numberValue(candidate.total).toFixed(2) }}
              </option>
            </select>
          </div>

          <div *ngIf="modal.type === 'split'" class="space-y-3">
            <div>
              <label class="pos-label">New ticket name</label>
              <input class="pos-input mt-2" [(ngModel)]="actionForm.name" placeholder="Split ticket" />
            </div>
            <div class="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div class="text-sm font-semibold text-slate-800">Select quantities to move</div>
              <div class="mt-3 grid gap-3">
                <div *ngFor="let item of modal.hold.items" class="grid gap-2 md:grid-cols-[minmax(0,1fr)_120px]">
                  <div>
                    <div class="font-medium text-slate-900">{{ item.product.nameKm || item.product.nameEn || 'Item' }}</div>
                    <div class="text-xs text-slate-500">Line #{{ item.id }} • Qty {{ item.qty }}</div>
                  </div>
                  <input
                    class="pos-input"
                    type="number"
                    min="0"
                    [max]="item.qty"
                    [ngModel]="splitQty(item.id)"
                    (ngModelChange)="updateSplitQty(item.id, $event, item.qty)"
                  />
                </div>
              </div>
            </div>
          </div>

          <div *ngIf="modal.type === 'transfer'">
            <label class="pos-label">Assign employee</label>
            <select class="pos-input mt-2" [(ngModel)]="actionForm.employeeId">
              <option [ngValue]="null">Unassigned</option>
              <option *ngFor="let user of staffUsers()" [ngValue]="user.id">{{ user.fullName }} (#{{ user.id }})</option>
            </select>
          </div>

          <div *ngIf="modal.type === 'delete'" class="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            This will void the ticket and remove it from the open queue.
          </div>
        </div>

        <div class="mt-6 flex justify-end gap-2">
          <button class="pos-secondary-button" (click)="closeActionModal()">Cancel</button>
          <button class="pos-button" [disabled]="submittingAction()" (click)="submitAction()">
            {{ submittingAction() ? 'Saving...' : actionSubmitLabel() }}
          </button>
        </div>
      </div>
    </div>
  `
})
export class BillsPageComponent {
  private api = inject(ApiService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private toast = inject(ToastService);
  private currency_svc: CurrencyService = inject(CurrencyService);
  readonly currencySymbol = this.currency_svc.symbol;

  authSignal = authSignal;
  holds = signal<HeldTicket[]>([]);
  predefinedTickets = signal<PredefinedTicket[]>([]);
  staffUsers = signal<any[]>([]);
  query = '';
  activeFilter = signal<TicketFilter>('ALL');
  actionMenuTicketId = signal<number | null>(null);
  actionModal = signal<TicketActionState | null>(null);
  submittingAction = signal(false);
  splitSelections = signal<Record<string, number>>({});
  actionForm: {
    name: string;
    predefinedTicketId: number | null;
    targetTicketId: number | null;
    employeeId: number | null;
  } = {
    name: '',
    predefinedTicketId: null,
    targetTicketId: null,
    employeeId: null
  };

  filterChips: Array<{ id: TicketFilter; label: string }> = [
    { id: 'ALL', label: 'All' },
    { id: 'RESTAURANT', label: 'Restaurant' },
    { id: 'RETAIL', label: 'Retail' },
    { id: 'MINE', label: 'Mine' },
    { id: 'UNASSIGNED', label: 'Unassigned' }
  ];

  filteredHolds = computed(() => {
    const term = this.query.trim().toLowerCase();
    return this.holds().filter((hold) => {
      if (!this.matchesFilter(hold, this.activeFilter())) return false;
      if (!term) return true;
      const haystack = [
        hold.code,
        hold.displayName,
        hold.tableName,
        hold.comment,
        hold.storeId,
        hold.terminalId
      ].join(' ').toLowerCase();
      return haystack.includes(term);
    });
  });

  constructor() {
    this.currency_svc.load();
    this.route.queryParamMap.subscribe((params) => {
      const query = params.get('q');
      const filter = params.get('filter') as TicketFilter | null;
      this.query = query?.trim() || '';
      this.activeFilter.set(this.isTicketFilter(filter) ? filter : 'ALL');
    });
    this.reload();
    this.loadStaffUsers();
  }

  reload() {
    this.api.get<HeldTicket[]>('/api/pos/held-tickets').subscribe({
      next: (res) => {
        const holds = res || [];
        this.holds.set(holds);
        this.loadPredefinedTickets(holds);
      },
      error: () => {
        this.holds.set([]);
        this.toast.error('Failed to load held tickets');
      }
    });
  }

  private isTicketFilter(value: string | null): value is TicketFilter {
    return value === 'ALL'
      || value === 'RESTAURANT'
      || value === 'RETAIL'
      || value === 'MINE'
      || value === 'UNASSIGNED';
  }

  openHold(hold: HeldTicket) {
    this.router.navigate(['/pos'], { queryParams: { holdId: hold.id } });
  }

  openActionModal(type: TicketActionType, hold: HeldTicket) {
    this.actionMenuTicketId.set(null);
    this.actionModal.set({ type, hold });
    this.submittingAction.set(false);
    this.splitSelections.set({});
    this.actionForm = {
      name: hold.displayName || hold.code || '',
      predefinedTicketId: hold.predefinedTicketId || this.availablePredefinedTickets(hold)[0]?.id || null,
      targetTicketId: this.mergeCandidates(hold)[0]?.id || null,
      employeeId: hold.assignedEmployeeId || null
    };
    setTimeout(() => this.focusFirstMenuItem('.pos-modal-card button, .pos-modal-card input, .pos-modal-card select, .pos-modal-card textarea'));
  }

  closeActionModal() {
    this.actionModal.set(null);
    this.submittingAction.set(false);
    this.splitSelections.set({});
  }

  toggleTicketActionMenu(ticketId: number) {
    const next = this.actionMenuTicketId() === ticketId ? null : ticketId;
    this.actionMenuTicketId.set(next);
    if (next !== null) {
      setTimeout(() => this.focusFirstMenuItem('.ticket-action-menu .ticket-action-menu-item'));
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (!target.closest('.ticket-action-menu') && !target.closest('.ticket-action-trigger')) {
      this.actionMenuTicketId.set(null);
    }
  }

  @HostListener('document:keydown.escape', ['$event'])
  onDocumentEscape(event: KeyboardEvent) {
    if (this.actionModal()) {
      this.closeActionModal();
      event.preventDefault();
      return;
    }
    if (this.actionMenuTicketId() !== null) {
      this.focusTicketTrigger(this.actionMenuTicketId()!);
      this.actionMenuTicketId.set(null);
      event.preventDefault();
    }
  }

  @HostListener('document:keydown', ['$event'])
  onDocumentMenuNavigation(event: KeyboardEvent) {
    if (this.actionModal()) {
      if (event.key === 'Tab') {
        if (this.handleTabTrap(event, '.pos-modal-card button, .pos-modal-card input, .pos-modal-card select, .pos-modal-card textarea')) {
          return;
        }
      }
      return;
    }
    if (this.actionMenuTicketId() === null) {
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      return;
    }
    const items = this.getFocusableMenuItems('.ticket-action-menu .ticket-action-menu-item');
    if (!items.length) {
      return;
    }
    const active = document.activeElement as HTMLElement | null;
    let index = items.findIndex(item => item === active);

    switch (event.key) {
      case 'Home':
        index = 0;
        break;
      case 'End':
        index = items.length - 1;
        break;
      case 'ArrowUp':
        index = index <= 0 ? items.length - 1 : index - 1;
        break;
      default:
        index = index === -1 || index === items.length - 1 ? 0 : index + 1;
        break;
    }

    items[index]?.focus();
    event.preventDefault();
  }

  actionModalTitle() {
    const type = this.actionModal()?.type;
    switch (type) {
      case 'rename':
        return 'Rename Ticket';
      case 'move':
        return 'Move Ticket';
      case 'merge':
        return 'Merge Ticket';
      case 'split':
        return 'Split Ticket';
      case 'transfer':
        return 'Transfer Ticket';
      case 'delete':
        return 'Delete Ticket';
      default:
        return 'Ticket Action';
    }
  }

  actionSubmitLabel() {
    const type = this.actionModal()?.type;
    switch (type) {
      case 'rename':
        return 'Save Name';
      case 'move':
        return 'Move Ticket';
      case 'merge':
        return 'Merge Ticket';
      case 'split':
        return 'Create Split';
      case 'transfer':
        return 'Assign Ticket';
      case 'delete':
        return 'Delete Ticket';
      default:
        return 'Save';
    }
  }

  splitQty(lineId: string) {
    return this.splitSelections()[lineId] || 0;
  }

  updateSplitQty(lineId: string, value: any, maxQty: number) {
    const parsed = Number(value);
    const safeQty = Number.isFinite(parsed) ? Math.min(Math.max(0, parsed), maxQty) : 0;
    this.splitSelections.set({ ...this.splitSelections(), [lineId]: safeQty });
  }

  submitAction() {
    const modal = this.actionModal();
    if (!modal || this.submittingAction()) return;

    switch (modal.type) {
      case 'rename':
        this.submitRename(modal.hold);
        return;
      case 'move':
        this.submitMove(modal.hold);
        return;
      case 'merge':
        this.submitMerge(modal.hold);
        return;
      case 'split':
        this.submitSplit(modal.hold);
        return;
      case 'transfer':
        this.submitTransfer(modal.hold);
        return;
      case 'delete':
        this.submitDelete(modal.hold);
        return;
      default:
        return;
    }
  }

  availablePredefinedTickets(hold: HeldTicket) {
    return this.predefinedTickets()
      .filter(ticket => ticket.active)
      .filter(ticket => ticket.storeId === hold.storeId || !hold.storeId);
  }

  mergeCandidates(hold: HeldTicket) {
    return this.holds().filter(candidate => candidate.id !== hold.id);
  }

  ticketMode(hold: HeldTicket): 'RESTAURANT' | 'RETAIL' {
    return hold.tableName || hold.predefinedTicketId ? 'RESTAURANT' : 'RETAIL';
  }

  ticketLabel(hold: HeldTicket): string {
    return hold.displayName || hold.code || `#${hold.id}`;
  }

  numberValue(value: unknown): number {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  private submitRename(hold: HeldTicket) {
    const name = this.actionForm.name.trim();
    if (!name) {
      this.toast.error('Ticket name is required');
      return;
    }
    this.submittingAction.set(true);
    this.api.patch<HeldTicket>(`/api/pos/held-tickets/${hold.id}`, this.toUpsertRequest(hold, { displayName: name })).subscribe({
      next: () => this.finishAction('Ticket renamed'),
      error: (err) => this.handleActionError(err, 'Failed to rename ticket')
    });
  }

  private submitMove(hold: HeldTicket) {
    if (!this.actionForm.predefinedTicketId) {
      this.toast.error('Select a predefined ticket slot');
      return;
    }
    this.submittingAction.set(true);
    this.api.post(`/api/pos/held-tickets/${hold.id}/move`, {
      targetPredefinedTicketId: this.actionForm.predefinedTicketId
    }).subscribe({
      next: () => this.finishAction('Ticket moved'),
      error: (err) => this.handleActionError(err, 'Failed to move ticket')
    });
  }

  private submitMerge(hold: HeldTicket) {
    if (!this.actionForm.targetTicketId) {
      this.toast.error('Select a target ticket');
      return;
    }
    this.submittingAction.set(true);
    this.api.post('/api/pos/held-tickets/merge', {
      targetTicketId: this.actionForm.targetTicketId,
      sourceTicketIds: [hold.id],
      idempotencyKey: `merge_${hold.id}_${this.actionForm.targetTicketId}_${Date.now()}`
    }).subscribe({
      next: () => this.finishAction('Ticket merged'),
      error: (err) => this.handleActionError(err, 'Failed to merge ticket')
    });
  }

  private submitSplit(hold: HeldTicket) {
    const name = this.actionForm.name.trim();
    const items = hold.items
      .map(item => ({ lineId: Number(item.id), qty: this.splitQty(item.id) }))
      .filter(item => Number.isFinite(item.lineId) && item.qty > 0);

    if (!name) {
      this.toast.error('Split ticket name is required');
      return;
    }
    if (!items.length) {
      this.toast.error('Choose at least one quantity to split');
      return;
    }

    this.submittingAction.set(true);
    this.api.post(`/api/pos/held-tickets/${hold.id}/split`, {
      idempotencyKey: `split_${hold.id}_${Date.now()}`,
      targets: [{ newTicketName: name, items }]
    }).subscribe({
      next: () => this.finishAction('Ticket split'),
      error: (err) => this.handleActionError(err, 'Failed to split ticket')
    });
  }

  private submitTransfer(hold: HeldTicket) {
    this.submittingAction.set(true);
    this.api.post(`/api/pos/held-tickets/${hold.id}/assign`, {
      assignedEmployeeId: this.actionForm.employeeId
    }).subscribe({
      next: () => this.finishAction('Ticket transferred'),
      error: (err) => this.handleActionError(err, 'Failed to transfer ticket')
    });
  }

  private submitDelete(hold: HeldTicket) {
    this.submittingAction.set(true);
    this.api.delete(`/api/pos/held-tickets/${hold.id}`).subscribe({
      next: () => this.finishAction('Ticket deleted'),
      error: (err) => this.handleActionError(err, 'Failed to delete ticket')
    });
  }

  private finishAction(message: string) {
    this.toast.success(message);
    this.closeActionModal();
    this.reload();
  }

  private handleActionError(err: any, fallback: string) {
    this.submittingAction.set(false);
    this.toast.error(err?.error?.message || fallback);
  }

  private loadPredefinedTickets(holds: HeldTicket[]) {
    const storeId = holds.find(hold => hold.storeId)?.storeId;
    if (!storeId) {
      this.predefinedTickets.set([]);
      return;
    }
    this.api.get<PredefinedTicket[]>(`/api/pos/predefined-tickets?storeId=${encodeURIComponent(storeId)}`).subscribe({
      next: (res) => this.predefinedTickets.set(res || []),
      error: () => this.predefinedTickets.set([])
    });
  }

  private loadStaffUsers() {
    this.api.get<any[]>('/api/users').subscribe({
      next: (res) => this.staffUsers.set((res || []).filter(user => user.active !== false)),
      error: () => this.staffUsers.set([])
    });
  }

  private focusFirstMenuItem(selector: string) {
    this.getFocusableMenuItems(selector)[0]?.focus();
  }

  private focusTicketTrigger(ticketId: number) {
    document.querySelector<HTMLElement>(`.ticket-action-trigger[data-ticket-id="${ticketId}"]`)?.focus();
  }

  private getFocusableMenuItems(selector: string): HTMLElement[] {
    return Array.from(document.querySelectorAll<HTMLElement>(selector))
      .filter(item => !item.hasAttribute('disabled'))
      .filter(item => item.tabIndex !== -1);
  }

  private handleTabTrap(event: KeyboardEvent, selector: string): boolean {
    const items = this.getFocusableMenuItems(selector);
    if (!items.length) {
      return false;
    }
    const active = document.activeElement as HTMLElement | null;
    const currentIndex = items.findIndex(item => item === active);

    if (event.shiftKey) {
      if (currentIndex <= 0) {
        items[items.length - 1]?.focus();
        event.preventDefault();
        return true;
      }
      return false;
    }

    if (currentIndex === -1 || currentIndex === items.length - 1) {
      items[0]?.focus();
      event.preventDefault();
      return true;
    }
    return false;
  }

  private matchesFilter(hold: HeldTicket, filter: TicketFilter): boolean {
    const currentUserId = this.authSignal().user?.id;
    switch (filter) {
      case 'RESTAURANT':
        return this.ticketMode(hold) === 'RESTAURANT';
      case 'RETAIL':
        return this.ticketMode(hold) === 'RETAIL';
      case 'UNASSIGNED':
        return !hold.assignedEmployeeId;
      case 'MINE':
        return !!currentUserId && (hold.cashierId === currentUserId || hold.assignedEmployeeId === currentUserId);
      default:
        return true;
    }
  }

  private toUpsertRequest(hold: HeldTicket, overrides: Partial<{ displayName: string; comment: string }>) {
    return {
      id: hold.id,
      status: hold.status,
      tableName: hold.tableName,
      storeId: hold.storeId,
      terminalId: hold.terminalId,
      shiftId: hold.shiftId,
      cashierId: hold.cashierId,
      displayName: overrides.displayName ?? hold.displayName,
      comment: overrides.comment ?? hold.comment,
      assignedEmployeeId: hold.assignedEmployeeId,
      predefinedTicketId: hold.predefinedTicketId,
      version: 0,
      items: hold.items.map(item => ({
        lineId: Number(item.id),
        qty: item.qty,
        unitPrice: item.unitPrice,
        discount: item.discount,
        note: item.note,
        product: {
          id: item.product.id,
          sku: item.product.sku,
          barcode: item.product.barcode,
          nameEn: item.product.nameEn,
          nameKm: item.product.nameKm,
          price: item.product.price
        }
      }))
    };
  }
}
