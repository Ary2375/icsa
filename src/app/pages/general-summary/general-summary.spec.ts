import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { Result } from '../../models/result.model';
import { ResultsService } from '../../services/results/results';
import { GeneralSummary } from './general-summary';
import { By } from '@angular/platform-browser';
import { SummaryRadarView } from '../../components/summary-radar-view/summary-radar-view';

describe('GeneralSummary', () => {
  let fixture: ComponentFixture<GeneralSummary>;
  const make = (caseStudy: string, tool: string, strategy: string, value: number) =>
    Object.assign(new Result(), { caseStudy, tool, strategy, comparisonGroup: 'llm', CiD: value, CMod: value });
  const data = [
    make('demo', 'A', '30k_ai', 10),
    make('demo', 'A', '30k_ai_gfsm', 20),
    make('other', 'B', '50k_concat_gfsm', 50),
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GeneralSummary],
      providers: [{ provide: ResultsService, useValue: { getResults: () => of(data) } }],
    }).compileComponents();
    fixture = TestBed.createComponent(GeneralSummary);
    await fixture.whenStable();
  });

  it('loads all repositories and applies metric and configuration filters', () => {
    const component = fixture.componentInstance;
    const host: HTMLElement = fixture.nativeElement;
    component.selectedMetrics.set(['CiD', 'CMod']);
    fixture.detectChanges();
    expect(host.querySelectorAll('app-general-summary-view .chart')).toHaveLength(2);
    expect(host.querySelectorAll('app-general-summary-view .repository')).toHaveLength(4);
    expect(host.querySelector('h1')?.textContent).toContain('General summary');
    expect([...host.querySelectorAll('.view-switch button')].map(button => button.textContent?.trim()))
      .toEqual(['Distributions', 'Heatmap', 'Radar summary', 'Only']);
    component.selectedConfigs.set([data[1].configKey]);
    fixture.detectChanges();
    expect(host.querySelector('app-general-summary-view .missing')?.getAttribute('title')).toContain('N/A');
    component.selectedMetrics.set([]);
    fixture.detectChanges();
    expect(host.querySelector('app-general-summary-view')?.textContent).toContain('Select at least one metric');
  });

  it('opens a single radar summary across all repositories and applies filters', () => {
      const component = fixture.componentInstance;
      const host: HTMLElement = fixture.nativeElement;
      component.selectedMetrics.set(['CiD', 'CMod']);
      fixture.detectChanges();
      const button = [...host.querySelectorAll<HTMLButtonElement>('.view-switch button')]
        .find(button => button.textContent?.trim() === 'Radar summary')!;
      button.click();
      fixture.detectChanges();
      expect(button.getAttribute('aria-pressed')).toBe('true');
      expect(host.querySelectorAll('app-summary-radar-view')).toHaveLength(1);
      expect(host.querySelector('app-general-summary-view')).toBeNull();
      const radar: SummaryRadarView = fixture.debugElement.query(By.directive(SummaryRadarView)).componentInstance;
      expect(radar.series()).toHaveLength(2);
      expect(radar.series()[1].cells[0].value).toBe(35);
      expect(radar.series()[1].cells[0].count).toBe(2);
      expect(host.querySelector('app-summary-radar-view table')).toBeNull();
      component.selectedConfigs.set([data[1].configKey]);
      fixture.detectChanges();
      expect(radar.series()[0].cells[0].value).toBe(20);
      component.selectedConfigs.set([]);
      fixture.detectChanges();
      expect(host.querySelector('app-summary-radar-view')?.textContent).toContain('No matching');
  });

  it('opens only comparisons and uses the selected matching configuration and references', () => {
    const component = fixture.componentInstance;
    const host: HTMLElement = fixture.nativeElement;
    const only = make('demo', 'A', '30k_ai_only_gfsm', 5);
    const sota = Object.assign(make('demo', 'DATACENTRIC', 'default', 70), { comparisonGroup: 'literature' });
    const ground = Object.assign(make('demo', 'GROUND_TRUTH', 'default', 100), { comparisonGroup: 'literature' });
    component.results.set([...data, only, sota, ground]);
    component.selectedConfigs.set([...data, only, sota, ground].map(result => result.configKey));
    component.selectedMetrics.set(['CiD']);
    fixture.detectChanges();
    const button = [...host.querySelectorAll<HTMLButtonElement>('.view-switch button')]
      .find(button => button.textContent?.trim() === 'Only')!;
    button.click();
    fixture.detectChanges();
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(host.querySelector('app-general-summary-view h2')?.textContent).toBe('Behavioral-only');
    expect(host.querySelectorAll('.chart')).toHaveLength(1);
    expect(host.querySelector('.only-heatmap td')?.textContent?.trim()).toBe('-15.0');
    const bars = host.querySelectorAll('.chart .repository:first-child .bar');
    expect(bars[0].getAttribute('title')).toContain('Behavioral model only: median 5');
    expect(bars[1].getAttribute('title')).toContain('median 70');
    expect(bars[2].getAttribute('title')).toContain('median 100');
    expect(host.querySelector('.chart details')).toBeNull();
    component.selectedConfigs.set([only.configKey]);
    fixture.detectChanges();
    expect(host.querySelector('.only-heatmap td')?.textContent).toContain('N/A');
    component.selectedConfigs.set([]);
    fixture.detectChanges();
    expect(host.textContent).toContain('No behavioral-only configurations');
  });

  it('switches to repository heatmaps and applies baseline filters independently', () => {
    const component = fixture.componentInstance;
    const host: HTMLElement = fixture.nativeElement;
    component.selectedMetrics.set(['CiD']);
    component.selectedConfigs.set(data.map(result => result.configKey));
    fixture.detectChanges();
    const button = [...host.querySelectorAll<HTMLButtonElement>('.view-switch button')]
      .find(item => item.textContent?.trim() === 'Heatmap')!;
    button.click();
    fixture.detectChanges();
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(host.querySelector('app-general-summary-view')).toBeNull();
    expect(host.querySelectorAll('app-heatmap-view .chart')).toHaveLength(2);
    expect(host.querySelectorAll('app-heatmap-view tbody')[0].textContent).toContain('+10.0');
    expect(host.querySelectorAll('app-heatmap-view tbody')[1].textContent).toContain('N/A');
    expect(host.querySelector('app-heatmap-view .note')).toBeNull();
    expect(host.querySelector('app-heatmap-view caption')).toBeNull();
    component.selectedConfigs.set([data[1].configKey, data[2].configKey]);
    fixture.detectChanges();
    expect(host.querySelectorAll('app-heatmap-view tbody')[0].textContent).toContain('N/A');
    component.selectedMetrics.set([]);
    fixture.detectChanges();
    expect(host.querySelector('app-heatmap-view')?.textContent).toContain('Select at least one metric');
  });

});
