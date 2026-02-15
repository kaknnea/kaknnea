import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-settings-page',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="pos-page animate-slideUp">
      <!-- Business Settings -->
      <div class="pos-section">
        <div>
          <div class="pos-label">🏢 Configuration</div>
          <div class="pos-heading">Business Settings</div>
          <div class="pos-subtitle">Business profile and receipt defaults.</div>
        </div>
        
        <div class="mt-6 grid gap-3 md:grid-cols-2">
          <div>
            <label class="pos-label">Business Name</label>
            <input class="pos-input" placeholder="e.g., KAKNNEA Coffee" [(ngModel)]="business.businessName" />
          </div>
          <div>
            <label class="pos-label">Logo URL</label>
            <input class="pos-input" placeholder="https://..." [(ngModel)]="business.logoUrl" />
          </div>
          <div>
            <label class="pos-label">Address</label>
            <input class="pos-input" placeholder="Business address" [(ngModel)]="business.address" />
          </div>
          <div>
            <label class="pos-label">Phone</label>
            <input class="pos-input" placeholder="+855 XX XXX XXX" [(ngModel)]="business.phone" />
          </div>
          <div>
            <label class="pos-label">Tax Rate (%)</label>
            <input class="pos-input" placeholder="10" type="number" [(ngModel)]="business.taxRate" />
          </div>
          <div>
            <label class="pos-label">Currency</label>
            <select class="pos-input" [(ngModel)]="business.currency">
              <option value="KHR">💴 KHR (Khmer Riel)</option>
              <option value="USD">💵 USD (US Dollar)</option>
            </select>
          </div>
          <div class="md:col-span-2">
            <label class="pos-label">Receipt Footer</label>
            <input class="pos-input" placeholder="Thank you for your purchase!" [(ngModel)]="business.receiptFooter" />
          </div>
          <div>
            <label class="pos-label">Default Language</label>
            <select class="pos-input" [(ngModel)]="business.defaultLanguage">
              <option value="km">🇰🇭 Khmer</option>
              <option value="en">🇬🇧 English</option>
            </select>
          </div>
        </div>
        
        <div class="mt-4">
          <button class="pos-button w-full md:w-auto" (click)="saveBusiness()">💾 Save Business Settings</button>
        </div>
      </div>

      <!-- Invoice Settings -->
      <div class="pos-section">
        <div>
          <div class="pos-label">📄 Invoice</div>
          <div class="pos-heading">Invoice Settings</div>
          <div class="pos-subtitle">Numbering, footer, and KHQR display.</div>
        </div>
        
        <div class="mt-6 grid gap-3 md:grid-cols-2">
          <div>
            <label class="pos-label">Invoice Prefix</label>
            <input class="pos-input" placeholder="e.g., INV-" [(ngModel)]="invoice.prefix" />
          </div>
          <div>
            <label class="pos-label">Next Invoice Number</label>
            <input class="pos-input" placeholder="1" type="number" [(ngModel)]="invoice.nextNumber" />
          </div>
          <div class="md:col-span-2">
            <label class="pos-label">Invoice Footer</label>
            <input class="pos-input" placeholder="Business footer text..." [(ngModel)]="invoice.footer" />
          </div>
          <div>
            <label class="pos-label">Show Tax on Invoice</label>
            <select class="pos-input" [(ngModel)]="invoice.showTax">
              <option [ngValue]="true">✅ Yes</option>
              <option [ngValue]="false">❌ No</option>
            </select>
          </div>
          <div>
            <label class="pos-label">Show KHQR Code</label>
            <select class="pos-input" [(ngModel)]="invoice.showKhqr">
              <option [ngValue]="true">✅ Yes</option>
              <option [ngValue]="false">❌ No</option>
            </select>
          </div>
          <div>
            <label class="pos-label">Default Invoice Format</label>
            <select class="pos-input" [(ngModel)]="invoice.defaultInvoiceFormat">
              <option value="STANDARD">🧾 Standard (A4)</option>
              <option value="THERMAL">🧾 Thermal (80mm)</option>
            </select>
          </div>
          <div>
            <label class="pos-label">Default Receipt Format</label>
            <select class="pos-input" [(ngModel)]="invoice.defaultReceiptFormat">
              <option value="THERMAL">🧾 Thermal (80mm)</option>
              <option value="STANDARD">🧾 Standard (A4)</option>
            </select>
          </div>
        </div>
        
        <div class="mt-4">
          <button class="pos-button w-full md:w-auto" (click)="saveInvoice()">💾 Save Invoice Settings</button>
        </div>
      </div>

      <div class="pos-section">
        <div>
          <div class="pos-label">🖨️ Printer</div>
          <div class="pos-heading">Printer Settings</div>
          <div class="pos-subtitle">Thermal printer connection and defaults.</div>
        </div>

        <div class="mt-6 grid gap-3 md:grid-cols-2">
          <div>
            <label class="pos-label">Printer Name</label>
            <input class="pos-input" placeholder="e.g., Epson TM-T20" [(ngModel)]="invoice.printerName" />
          </div>
          <div>
            <label class="pos-label">Printer Type</label>
            <select class="pos-input" [(ngModel)]="invoice.printerType">
              <option value="USB">USB</option>
              <option value="NETWORK">Network</option>
              <option value="BLUETOOTH">Bluetooth</option>
            </select>
          </div>
          <div class="md:col-span-2">
            <label class="pos-label">Printer Address</label>
            <input class="pos-input" placeholder="USB path or IP:port" [(ngModel)]="invoice.printerAddress" />
          </div>
        </div>

        <div class="mt-4">
          <button class="pos-button w-full md:w-auto" (click)="saveInvoice()">💾 Save Printer Settings</button>
        </div>
      </div>

      <div class="pos-section">
        <div>
          <div class="pos-label">🧺 Sample Data</div>
          <div class="pos-heading">Generate Sample Products</div>
          <div class="pos-subtitle">Seed real sample items and prices by business type.</div>
        </div>

        <div class="mt-6 grid gap-3 md:grid-cols-[1fr_auto]">
          <div>
            <label class="pos-label">Business Category</label>
            <select class="pos-input" [(ngModel)]="sampleSeed.businessType">
              <option value="COFFEE_SHOP">☕ Coffee Shop</option>
              <option value="RESTAURANT">🍽️ Restaurant</option>
              <option value="MART">🛒 Mart</option>
            </select>
          </div>
          <label class="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" [(ngModel)]="sampleSeed.resetAll" />
            Clear existing sales, payments, stock, products, and categories
          </label>
          <div class="flex items-end">
            <button class="pos-button w-full md:w-auto" [disabled]="seedingSamples" (click)="seedSamples()">
              {{ seedingSamples ? 'Generating...' : '⚡ Generate Samples' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  `
})
export class SettingsPageComponent {
  private api = inject(ApiService);
  business: any = { businessName: '', logoUrl: '', address: '', phone: '', taxRate: 0, currency: 'KHR', receiptFooter: '', defaultLanguage: 'km' };
  invoice: any = {
    prefix: 'INV',
    nextNumber: 1,
    footer: '',
    showTax: true,
    showKhqr: true,
    printerName: '',
    printerType: 'USB',
    printerAddress: '',
    defaultInvoiceFormat: 'STANDARD',
    defaultReceiptFormat: 'THERMAL'
  };
  sampleSeed = { businessType: 'COFFEE_SHOP', resetAll: true };
  seedingSamples = false;

  constructor() {
    this.load();
  }

  load() {
    this.api.get<any>('/api/settings/business').subscribe(res => {
      if (res) this.business = res;
    });
    this.api.get<any>('/api/settings/invoice').subscribe(res => {
      if (res) this.invoice = res;
    });
  }

  saveBusiness() {
    this.api.put('/api/settings/business', this.business).subscribe(() => {
      alert('Business settings saved!');
    });
  }

  saveInvoice() {
    this.api.put('/api/settings/invoice', this.invoice).subscribe(() => {
      alert('Invoice settings saved!');
    });
  }

  seedSamples() {
    if (this.seedingSamples) return;
    if (this.sampleSeed.resetAll) {
      const confirmed = confirm('This will delete sales, payments, stock, products, and categories. Continue?');
      if (!confirmed) {
        this.seedingSamples = false;
        return;
      }
    }
    this.seedingSamples = true;
    this.api.post<any>('/api/products/seed-samples', this.sampleSeed).subscribe({
      next: (res) => {
        const createdProducts = res?.productsCreated ?? 0;
        const createdCategories = res?.categoriesCreated ?? 0;
        alert(`Sample products generated: ${createdProducts} items, ${createdCategories} categories.`);
        this.seedingSamples = false;
      },
      error: (err) => {
        const message = err?.error?.message || 'Failed to generate samples';
        alert(message);
        this.seedingSamples = false;
      }
    });
  }
}
