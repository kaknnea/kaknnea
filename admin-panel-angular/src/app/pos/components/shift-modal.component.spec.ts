import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ShiftModalComponent } from './shift-modal.component';

describe('ShiftModalComponent', () => {
  let fixture: ComponentFixture<ShiftModalComponent>;
  let component: ShiftModalComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ShiftModalComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(ShiftModalComponent);
    component = fixture.componentInstance;
    component.open = true;
    component.stores = [{ id: 1, name: 'Main Store' }];
    component.selectedStoreId = 1;
    fixture.detectChanges();
  });

  it('should emit opening cash with the selected store', () => {
    const emitSpy = spyOn(component.confirm, 'emit');
    component.openingCash = 120;
    component.submit();

    expect(emitSpy).toHaveBeenCalledWith({
      openingCash: 120,
      storeId: 1
    });
  });
});
