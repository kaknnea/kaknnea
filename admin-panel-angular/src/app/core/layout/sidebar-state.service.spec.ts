import { TestBed } from '@angular/core/testing';

import { SidebarStateService } from './sidebar-state.service';

describe('SidebarStateService', () => {
  let service: SidebarStateService;

  beforeEach(() => {
    localStorage.removeItem('kaknnea_sidebar_minimized');
    localStorage.removeItem('kaknnea_sidebar_groups');

    TestBed.configureTestingModule({
      providers: [SidebarStateService]
    });

    service = TestBed.inject(SidebarStateService);
  });

  afterEach(() => {
    localStorage.removeItem('kaknnea_sidebar_minimized');
    localStorage.removeItem('kaknnea_sidebar_groups');
  });

  it('should default groups to open when not initialized', () => {
    expect(service.isGroupOpen('Sales')()).toBeTrue();
  });

  it('should persist minimized state', () => {
    service.setMinimized(true);
    expect(service.minimized()).toBeTrue();
    expect(localStorage.getItem('kaknnea_sidebar_minimized')).toBe('true');
  });

  it('should persist group toggle state', () => {
    service.ensureGroups([
      { name: 'Sales', defaultOpen: true },
      { name: 'Employees', defaultOpen: false }
    ]);
    service.toggleGroup('Sales');

    expect(service.isGroupOpen('Sales')()).toBeFalse();
    expect(JSON.parse(localStorage.getItem('kaknnea_sidebar_groups') || '{}').Sales).toBeFalse();
  });

  it('should open active group explicitly', () => {
    service.ensureGroups([{ name: 'Management', defaultOpen: true }]);
    service.setGroupState('Management', false);

    service.openGroupForRoute('Management');

    expect(service.isGroupOpen('Management')()).toBeTrue();
  });

  it('should respect defaultOpen when seeding groups', () => {
    service.ensureGroups([{ name: 'Help', defaultOpen: false }]);
    expect(service.isGroupOpen('Help')()).toBeFalse();
  });
});
