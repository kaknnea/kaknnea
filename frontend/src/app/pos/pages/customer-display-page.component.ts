import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
// import { CustomerDisplayComponent } from '../components/customer-display.component';

/**
 * Customer Display Page Component
 * 
 * Provides a full-screen display for secondary monitors showing real-time
 * cart information and customer details. Designed for customer-facing displays
 * in retail and restaurant environments.
 * 
 * Usage: Navigate to /customer-display on a secondary monitor or tablet
 * to show live cart updates as cashier works at POS.
 */
@Component({
  selector: 'app-customer-display-page',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="h-screen w-screen overflow-hidden bg-slate-900">
      <div class="text-white text-center pt-20">
        <p>Customer Display Component Coming Soon...</p>
      </div>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      width: 100%;
      height: 100%;
    }
  `]
})
export class CustomerDisplayPageComponent {}
