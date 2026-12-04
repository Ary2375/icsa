import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { Result } from '../../models/result.model';
import { ResultsService } from '../../services/results/results';
import { GeneralSummary } from './general-summary';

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
    component.selectedConfigs.set([data[1].configKey]);
    fixture.detectChanges();
    expect(host.querySelector('app-general-summary-view')?.textContent).toContain('N/A');
    component.selectedMetrics.set([]);
    fixture.detectChanges();
    expect(host.querySelector('app-general-summary-view')?.textContent).toContain('Select at least one metric');
  });
});
