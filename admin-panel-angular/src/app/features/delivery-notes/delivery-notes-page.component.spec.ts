import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { DeliveryNotesPageComponent } from './delivery-notes-page.component';
import { ApiService } from '../../core/services/api.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';

class MockI18nService {
  t(key: string): string {
    return DELIVERY_I18N[key] || key;
  }
}

describe('DeliveryNotesPageComponent', () => {
  let fixture: ComponentFixture<DeliveryNotesPageComponent>;
  let component: DeliveryNotesPageComponent;
  let api: jasmine.SpyObj<ApiService>;
  let toast: jasmine.SpyObj<ToastService>;
  let queryParams$: BehaviorSubject<any>;

  const sales = [
    {
      id: 1,
      invoiceNumber: 'SO-001',
      saleNumber: 'SO-001',
      status: 'HOLD',
      customerId: 7,
      customerName: 'Blue Orchid',
      orderDate: '2026-03-13',
      deliveryDate: '2026-03-14',
      createdAt: '2026-03-13T09:00:00Z',
      lines: [
        { id: 11, productId: 101, productNameEn: 'Arabica Beans', quantity: 2 }
      ]
    },
    {
      id: 2,
      invoiceNumber: 'SO-002',
      saleNumber: 'SO-002',
      status: 'PAID',
      customerId: 8,
      customerName: 'Lotus Cafe',
      orderDate: '2026-03-13',
      deliveryDate: '2026-03-15',
      createdAt: '2026-03-13T10:00:00Z',
      lines: [
        { id: 21, productId: 102, productNameEn: 'Milk Tea', quantity: 3 }
      ]
    }
  ];

  const notes = [
    {
      id: 91,
      noteNumber: 'DN-00091',
      saleId: 2,
      saleNumber: 'SO-002',
      customerId: 8,
      customerName: 'Lotus Cafe',
      status: 'DRAFT',
      deliveryDate: '2026-03-15',
      contactName: 'Nita',
      contactPhone: '012222333',
      deliveryAddress: 'Street 200',
      notes: 'Call before arrival',
      lines: [
        { id: 901, saleLineId: 21, productId: 102, productNameEn: 'Milk Tea', quantity: 2 }
      ]
    }
  ];

  beforeEach(async () => {
    api = jasmine.createSpyObj<ApiService>('ApiService', ['get', 'post', 'put']);
    toast = jasmine.createSpyObj<ToastService>('ToastService', ['success', 'error']);
    queryParams$ = new BehaviorSubject(convertToParamMap({ saleId: '1', customerId: '7', customer: 'Blue Orchid' }));

    api.get.and.callFake((url: string): any => {
      if (url === '/api/pos/sales') return of(sales);
      if (url === '/api/delivery-notes') return of(notes);
      return of([]);
    });
    api.post.and.returnValue(of(notes[0] as any));
    api.put.and.returnValue(of(notes[0] as any));

    await TestBed.configureTestingModule({
      imports: [DeliveryNotesPageComponent],
      providers: [
        { provide: ApiService, useValue: api },
        { provide: ToastService, useValue: toast },
        { provide: I18nService, useClass: MockI18nService },
        { provide: ActivatedRoute, useValue: { queryParamMap: queryParams$.asObservable() } }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(DeliveryNotesPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('preselects the sales-order from query params and renders fulfillment metrics', () => {
    expect(component.form().saleId).toBe(1);
    expect(component.selectedSaleId()).toBe(1);
    expect(fixture.nativeElement.textContent).toContain('Sales order context loaded');
    expect(fixture.nativeElement.textContent).toContain('Open for Delivery');
    expect(fixture.nativeElement.textContent).toContain('Delivery note workspace');
  });

  it('renders segmented note states and note detail preview', () => {
    component.selectNote(notes[0] as any);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('All notes');
    expect(text).toContain('Pending');
    expect(text).toContain('DN-00091');
    expect(text).toContain('Call before arrival');
  });

  it('validates missing sale and invalid quantities before submit', () => {
    component.resetForm();
    component.save();

    expect(toast.error).toHaveBeenCalledWith('Select a sale first');
    expect(api.post).not.toHaveBeenCalledWith('/api/delivery-notes', jasmine.anything());

    component.selectSale(1);
    component.updateLine(0, 99);
    component.save();

    expect(component.form().lines[0].error).toBe('Quantity cannot exceed ordered quantity');
    expect(toast.error).toHaveBeenCalledWith('Add at least one delivery line');
  });

  it('posts creates, puts edits, and updates statuses with the correct endpoints', () => {
    component.selectSale(1);
    component.save();

    expect(api.post).toHaveBeenCalledWith('/api/delivery-notes', jasmine.objectContaining({
      saleId: 1,
      lines: [{ saleLineId: 11, quantity: 2 }]
    }));

    component.openNote(notes[0] as any);
    component.save();

    expect(api.put).toHaveBeenCalledWith('/api/delivery-notes/91/details', jasmine.objectContaining({
      saleId: 2
    }));

    component.updateStatus(91, 'DISPATCHED');
    expect(api.put).toHaveBeenCalledWith('/api/delivery-notes/91', { status: 'DISPATCHED' });
  });

  it('disables submit while save is in flight and restores after completion', () => {
    const saveSubject = new Subject<any>();
    api.post.and.returnValue(saveSubject.asObservable());

    component.selectSale(1);
    component.save();
    fixture.detectChanges();

    const saveButton: HTMLButtonElement = fixture.nativeElement.querySelector('#delivery-editor .pos-button');
    expect(component.saving()).toBeTrue();
    expect(saveButton.disabled).toBeTrue();

    saveSubject.next({
      id: 92,
      noteNumber: 'DN-00092',
      saleId: 1,
      saleNumber: 'SO-001',
      customerId: 7,
      customerName: 'Blue Orchid',
      status: 'DRAFT',
      deliveryDate: '2026-03-14',
      lines: [{ saleLineId: 11, productNameEn: 'Arabica Beans', quantity: 2 }]
    });
    saveSubject.complete();
    fixture.detectChanges();

    expect(component.saving()).toBeFalse();
  });

  it('surfaces duplicate active-note errors from the API', () => {
    api.post.and.returnValue(throwError(() => ({ error: { message: 'This sale already has an active delivery note' } })));

    component.selectSale(1);
    component.save();

    expect(toast.error).toHaveBeenCalledWith('This sale already has an active delivery note');
    expect(component.saveError()).toBe('This sale already has an active delivery note');
  });
});

const DELIVERY_I18N: Record<string, string> = {
  'delivery_notes.label': 'Delivery Note',
  'delivery_notes.title': 'Delivery Notes',
  'delivery_notes.subtitle': 'Manage delivery documents, dispatch status, and outbound handoff from sales orders and customer sales.',
  'delivery_notes.create_delivery': 'Create Delivery',
  'delivery_notes.export': 'Export',
  'delivery_notes.print': 'Print',
  'delivery_notes.refresh': 'Refresh',
  'delivery_notes.search_placeholder': 'Search delivery note, sales order, customer, contact, or address',
  'delivery_notes.clear_filters': 'Clear Filters',
  'delivery_notes.filtered_for_customer': 'Delivery notes are filtered for customer',
  'delivery_notes.records': 'records',
  'delivery_notes.walk_in': 'Walk-in',
  'delivery_notes.list_label': 'Delivery List',
  'delivery_notes.open_queue_title': 'Sales waiting for delivery note',
  'delivery_notes.workspace_title': 'Delivery note workspace',
  'delivery_notes.editor_label': 'Create Delivery Note',
  'delivery_notes.edit': 'Edit',
  'delivery_notes.generate_from_sale': 'Generate from sale',
  'delivery_notes.reset': 'Reset',
  'delivery_notes.select_sale': 'Select sale',
  'delivery_notes.selected_sale': 'Selected Sale',
  'delivery_notes.delivery_date': 'Delivery date',
  'delivery_notes.contact_name': 'Contact name',
  'delivery_notes.contact_phone': 'Contact phone',
  'delivery_notes.delivery_address': 'Delivery address',
  'delivery_notes.dispatch_note': 'Driver or dispatch note',
  'delivery_notes.dispatch_detail': 'Dispatch Detail',
  'delivery_notes.preview_title': 'Selected note line preview',
  'delivery_notes.prefill_title': 'Sales order context loaded',
  'delivery_notes.jump_to_editor': 'Jump to editor',
  'delivery_notes.has_active_note': 'active note exists',
  'delivery_notes.no_address': 'No address provided',
  'delivery_notes.empty_open': 'No open sales match the current search and filters.',
  'delivery_notes.empty_notes': 'No delivery notes match the current search and filters.',
  'delivery_notes.empty_preview': 'No delivery note preview is available.',
  'delivery_notes.empty_lines': 'Choose a sale to load deliverable lines.',
  'delivery_notes.loading_sales': 'Loading sales queue...',
  'delivery_notes.loading_notes': 'Loading delivery notes...',
  'delivery_notes.load_failed': 'Failed to load delivery-note workspace',
  'delivery_notes.error_select_sale': 'Select a sale first',
  'delivery_notes.error_delivery_date': 'Delivery date is required',
  'delivery_notes.error_add_line': 'Add at least one delivery line',
  'delivery_notes.error_invalid_qty': 'Enter a quantity greater than zero',
  'delivery_notes.error_qty_exceeds': 'Quantity cannot exceed ordered quantity',
  'delivery_notes.error_duplicate_active_note': 'This sale already has an active delivery note',
  'delivery_notes.error_create': 'Failed to create delivery note',
  'delivery_notes.error_update': 'Failed to update delivery note',
  'delivery_notes.success_created': 'Delivery note created',
  'delivery_notes.success_updated': 'Delivery note updated',
  'delivery_notes.success_dispatched': 'Delivery note dispatched',
  'delivery_notes.success_delivered': 'Delivery note delivered',
  'delivery_notes.success_cancelled': 'Delivery note cancelled',
  'delivery_notes.saving': 'Saving...',
  'delivery_notes.open': 'Open',
  'delivery_notes.dispatch': 'Dispatch',
  'delivery_notes.deliver': 'Deliver',
  'delivery_notes.cancel': 'Cancel',
  'delivery_notes.status.pending': 'Pending',
  'delivery_notes.status.in_transit': 'In Transit',
  'delivery_notes.status.completed': 'Completed',
  'delivery_notes.status.cancelled': 'Cancelled',
  'delivery_notes.filters.search': 'Search',
  'delivery_notes.filters.status': 'Status',
  'delivery_notes.filters.all_notes': 'All notes',
  'delivery_notes.filters.customer': 'Customer',
  'delivery_notes.filters.date': 'Date',
  'delivery_notes.filters.sales_order': 'Sales Order',
  'delivery_notes.cards.open_for_delivery': 'Open for Delivery',
  'delivery_notes.cards.open_for_delivery_hint': 'All available sales',
  'delivery_notes.cards.draft_notes': 'Draft Notes',
  'delivery_notes.cards.draft_notes_hint': 'Waiting to dispatch',
  'delivery_notes.cards.dispatched': 'Dispatched',
  'delivery_notes.cards.dispatched_hint': 'In transit',
  'delivery_notes.cards.delivered': 'Delivered',
  'delivery_notes.cards.delivered_hint': 'Completed handoff',
  'delivery_notes.tabs.open': 'Open for Delivery',
  'delivery_notes.columns.dn_no': 'DN No',
  'delivery_notes.columns.sales_order': 'Sales Order',
  'delivery_notes.columns.customer': 'Customer',
  'delivery_notes.columns.date': 'Date',
  'delivery_notes.columns.status': 'Status',
  'delivery_notes.columns.actions': 'Actions',
  'delivery_notes.columns.lines': 'Lines',
  'delivery_notes.sale_status.draft': 'Draft',
  'delivery_notes.sale_status.hold': 'Hold',
  'delivery_notes.sale_status.paid': 'Paid',
  'delivery_notes.sale_status.credit': 'Credit',
  'delivery_notes.sale_status.void': 'Void',
  'delivery_notes.sale_status.refunded': 'Refunded',
  'delivery_notes.status_message.draft': 'This sale is still a draft. Delivery is allowed, but billing and cashier review may still be incomplete.',
  'delivery_notes.status_message.hold': 'This sale order is confirmed and ready for fulfillment. Delivery note can be created normally.',
  'delivery_notes.status_message.paid': 'This sale is fully paid and ready for delivery.',
  'delivery_notes.status_message.credit': 'This sale is on customer credit. Delivery is allowed and receivable remains outstanding.',
  'delivery_notes.status_message.blocked': 'This sale is not in a normal selling state. Review carefully before dispatching.',
  'delivery_notes.readiness.ready': 'Ready to hand off',
  'delivery_notes.readiness.confirmed': 'Confirmed for fulfillment',
  'delivery_notes.readiness.credit': 'Customer credit delivery',
  'delivery_notes.readiness.review': 'Needs cashier review',
  'delivery_notes.readiness.blocked': 'Blocked from delivery',
  'delivery_notes.lines_title': 'Delivery lines',
  'delivery_notes.lines_subtitle': 'Review quantities before saving the note.',
  'delivery_notes.ordered_qty': 'Ordered qty:',
  'delivery_notes.contact_ready': 'Contact name captured for the handoff.',
  'delivery_notes.contact_missing_hint': 'Add a contact person before dispatch when possible.',
  'delivery_notes.phone_ready': 'Phone number is ready for driver coordination.',
  'delivery_notes.phone_missing_hint': 'Phone is optional, but strongly recommended for dispatch.',
  'delivery_notes.address_ready': 'Address is ready for the delivery team.',
  'delivery_notes.address_missing_hint': 'Add a full delivery address before dispatch.',
  'delivery_notes.missing_contact': 'Not provided',
  'delivery_notes.missing_phone': 'Not provided',
  'delivery_notes.unknown': 'Unknown'
};
