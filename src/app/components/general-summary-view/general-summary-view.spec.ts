import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Result } from '../../models/result.model';
import { GeneralSummaryView } from './general-summary-view';

describe('GeneralSummaryView', () => {
  let fixture: ComponentFixture<GeneralSummaryView>;
  let component: GeneralSummaryView;
  const llm = (repo: string, tool: string, strategy: string, value: number | undefined) =>
    Object.assign(new Result(), { caseStudy: repo, tool, strategy, comparisonGroup: 'llm', CiD: value });
  const reference = (repo: string, tool: string, strategy: string, value: number | undefined) =>
    Object.assign(new Result(), { caseStudy: repo, tool, strategy, comparisonGroup: 'literature', CiD: value });

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [GeneralSummaryView] }).compileComponents();
    fixture = TestBed.createComponent(GeneralSummaryView);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('caseStudies', ['demo', 'other']);
    fixture.componentRef.setInput('metrics', ['CiD']);
  });

  it('pools selected LLMs and chunk/aggregation runs per repository, with SOTA excluding ground truth', () => {
    const data = [
      llm('demo', 'A', '30k_ai', 10), llm('demo', 'B', '50k_concat', 20),
      llm('demo', 'A', '30k_ai_gfsm', 15), llm('demo', 'B', '80k_concat_gfsm', 45),
      llm('demo', 'A', '50k_ai_dfg', 30), llm('other', 'A', '30k_ai_gfsm', 5),
      reference('demo', 'GROUND_TRUTH', 'default', 100),
      reference('demo', 'DATACENTRIC', 'default', 20),
      reference('demo', 'MONO2MICRO', 'business', 30),
      reference('demo', 'MONO2MICRO', 'natural', 90),
      reference('other', 'GROUND_TRUTH', 'default', 70),
    ];
    fixture.componentRef.setInput('results', data);
    fixture.detectChanges();

    expect(component.groups().map(group => group.key)).toEqual(['gfsm', 'dfg']);
    const chart = component.groups()[0].charts[0];
    expect(chart.repositories[0].series.map(item => item.key)).toEqual(['baseline', 'variant', 'sota', 'ground']);
    expect(chart.repositories[0].series.map(item => item.distribution)).toEqual([
      { min: 10, median: 15, max: 20, count: 2 },
      { min: 15, median: 30, max: 45, count: 2 },
      { min: 20, median: 30, max: 90, count: 3 },
      { min: 100, median: 100, max: 100, count: 1 },
    ]);
    expect(chart.repositories[1].series[1].distribution?.median).toBe(5);
    expect(chart.repositories[1].series[2].distribution).toBeNull();
    expect(component.groups()[1].charts[0].repositories[0].series[1].distribution?.median).toBe(30);
    expect(fixture.nativeElement.querySelectorAll('.chart')).toHaveLength(2);
    expect(fixture.nativeElement.querySelectorAll('.repository')).toHaveLength(4);
    const host: HTMLElement = fixture.nativeElement;
    expect([...host.querySelectorAll('.legend .swatch')].map(element => element.className)).toEqual([
      'swatch baseline', 'swatch variant', 'swatch sota', 'swatch ground',
    ]);
    expect([...host.querySelectorAll('.repository:first-child .bar')].slice(0, 4).map(element => element.className)).toEqual([
      'bar baseline', 'bar variant', 'bar sota', 'bar ground',
    ]);
    expect(fixture.nativeElement.textContent).toContain('N/A');
  });

  it('handles missing metrics, negative values, zero medians and filtered baseline/references', () => {
    const data = [
      llm('demo', 'A', '30k_ai_gfsm', -20),
      llm('demo', 'A', '50k_concat_gfsm', 20),
      llm('demo', 'B', '80k_ai_gfsm', undefined),
      reference('demo', 'DATACENTRIC', 'default', 150),
      reference('demo', 'HyDec', 'default', NaN),
    ];
    fixture.componentRef.setInput('results', data);
    fixture.detectChanges();
    const chart = component.groups()[0].charts[0];
    expect(chart.min).toBe(-20);
    expect(chart.max).toBe(150);
    expect(component.position(chart, -20)).toBe(0);
    expect(component.position(chart, 150)).toBe(100);
    expect(chart.repositories[0].series[0].distribution).toBeNull();
    expect(chart.repositories[0].series[1].distribution).toEqual({ min: -20, median: 0, max: 20, count: 2 });
    expect(chart.repositories[0].series[1].missing).toBe(1);
    expect(chart.repositories[0].series[3].distribution).toBeNull();
    expect(chart.repositories[0].series[2].missing).toBe(1);
    fixture.componentRef.setInput('results', [data[0]]);
    fixture.detectChanges();
    expect(component.groups()[0].charts[0].repositories[0].series[2].distribution).toBeNull();
    fixture.componentRef.setInput('results', []);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No GFSM');
  });
});
