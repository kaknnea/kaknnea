import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MetricCardComponent } from './metric-card.component';
import { IconComponent } from '../icon/icon.component';

describe('MetricCardComponent', () => {
  let fixture: ComponentFixture<MetricCardComponent>;
  let component: MetricCardComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MetricCardComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(MetricCardComponent);
    component = fixture.componentInstance;
  });

  it('should render emoji icon when iconName is not provided', () => {
    component.iconEmoji = '⚠️';
    fixture.detectChanges();
    const emojiEl = fixture.nativeElement.querySelector('.icon-emoji');
    expect(emojiEl.textContent.trim()).toBe('⚠️');
    const iconEl = fixture.nativeElement.querySelector('app-icon');
    expect(iconEl).toBeNull();
  });

  it('should render app-icon when iconName is provided', () => {
    component.iconName = 'warning';
    fixture.detectChanges();
    const iconEl = fixture.nativeElement.querySelector('app-icon');
    expect(iconEl).toBeTruthy();
    expect(iconEl.querySelector('use')?.getAttribute('href')).toContain('#warning');
    const emojiEl = fixture.nativeElement.querySelector('.icon-emoji');
    expect(emojiEl).toBeNull();
  });

  it('should support trendIconName overriding trendIcon', () => {
    component.trendIcon = '↗️';
    component.trendIconName = 'trending_up';
    component.trendValue = '5%';
    fixture.detectChanges();

    const trendIcon = fixture.nativeElement.querySelector('.metric-trend app-icon');
    expect(trendIcon).toBeTruthy();
    expect(trendIcon.querySelector('use')?.getAttribute('href')).toContain('#trending_up');
    const trendEmoji = fixture.nativeElement.querySelector('.trend-icon');
    expect(trendEmoji).toBeNull();
  });
});
