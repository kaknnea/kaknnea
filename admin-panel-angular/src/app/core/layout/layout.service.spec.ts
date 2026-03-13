import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { LayoutService } from './layout.service';

describe('LayoutService', () => {
  let service: LayoutService;
  let routerSpy: jasmine.SpyObj<Router>;

  beforeEach(() => {
    const spy = jasmine.createSpyObj('Router', [], {
      events: of() // Mock router events as an observable
    });

    TestBed.configureTestingModule({
      providers: [
        LayoutService,
        { provide: Router, useValue: spy }
      ]
    });

    service = TestBed.inject(LayoutService);
    routerSpy = TestBed.inject(Router) as jasmine.SpyObj<Router>;
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should start with sidebar open', () => {
    expect(service.sidebarOpen()).toBeTrue();
  });

  it('should toggle sidebar', () => {
    service.toggleSidebar();
    expect(service.sidebarOpen()).toBeFalse();

    service.toggleSidebar();
    expect(service.sidebarOpen()).toBeTrue();
  });

  it('should open sidebar', () => {
    service.openSidebar();
    expect(service.sidebarOpen()).toBeTrue();
  });

  it('should close sidebar', () => {
    service.openSidebar();
    expect(service.sidebarOpen()).toBeTrue();

    service.closeSidebar();
    expect(service.sidebarOpen()).toBeFalse();
  });

  it('should set sidebar state explicitly', () => {
    service.setSidebarState(true);
    expect(service.sidebarOpen()).toBeTrue();

    service.setSidebarState(false);
    expect(service.sidebarOpen()).toBeFalse();
  });

  it('should return current sidebar state', () => {
    const state = service.getSidebarState();
    expect(state.open).toBeTrue();
    // Note: isMobile may be true in test environment due to headless browser
    expect(typeof state.isMobile).toBe('boolean');
  });
});