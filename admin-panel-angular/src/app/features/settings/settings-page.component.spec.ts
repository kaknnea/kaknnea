import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SettingsPageComponent } from './settings-page.component';

describe('SettingsPageComponent', () => {
  let fixture: ComponentFixture<SettingsPageComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SettingsPageComponent],
      providers: [provideRouter([])]
    }).compileComponents();

    fixture = TestBed.createComponent(SettingsPageComponent);
    fixture.detectChanges();
  });

  it('renders grouped settings navigation', () => {
    const groupTitles = Array.from<Element>(
      fixture.nativeElement.querySelectorAll('.settings-nav-group-title')
    ).map(node => node.textContent?.trim());

    expect(groupTitles).toEqual(['Business Core', 'Cashier and Commerce', 'Hardware', 'Sample and Data Setup']);
  });

  it('includes child route links for live settings modules', () => {
    const links = Array.from<Element>(
      fixture.nativeElement.querySelectorAll('.settings-nav-item')
    ).map(node => node.getAttribute('href') || '');

    expect(links).toContain('/settings/general');
    expect(links).toContain('/settings/company-profile');
    expect(links).toContain('/settings/tax');
    expect(links).toContain('/settings/payment-methods');
    expect(links).toContain('/settings/currencies');
    expect(links).toContain('/settings/units');
    expect(links).toContain('/settings/printers');
    expect(links).toContain('/settings/import-export');
  });
});
