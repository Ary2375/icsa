import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Result } from '../../models/result.model';
import { MetricSummaryView } from './metric-summary-view';

describe('MetricSummaryView', () => {
  let fixture: ComponentFixture<MetricSummaryView>;
  let component: MetricSummaryView;
  const result = (strategy: string, value: number | undefined, group: 'llm' | 'literature' = 'llm') =>
    Object.assign(new Result(), { caseStudy: 'demo', tool: 'LLM: Test', strategy, comparisonGroup: group, CiD: value });

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [MetricSummaryView] }).compileComponents();
    fixture = TestBed.createComponent(MetricSummaryView);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('metric', 'CiD');
  });

  it('summarizes each variant across chunks and aggregation with correct odd and even medians', () => {
    fixture.componentRef.setInput('results', [
      result('30k_ai_dfg', 30), result('30k_concat_dfg', 10),
      result('50k_ai_dfg', 40), result('80k_concat_dfg', 20),
      result('30k_ai_gfsm', 5), result('50k_concat_gfsm', 15), result('80k_ai_gfsm', 10),
      result('30k_ai', 50), result('80k_ai_only_dfg', 60),
      result('30k_ai_dfg', 99, 'literature'),
    ]);
    fixture.detectChanges();

    const rows = component.rows();
    expect(rows.map(row => row.variant)).toEqual(['', 'dfg', 'gfsm', 'only_dfg']);
    expect(rows[1].standard).toEqual({ min: 10, median: 25, max: 40, count: 4 });
    expect(rows[2].standard).toEqual({ min: 5, median: 10, max: 15, count: 3 });
    expect(rows[0].standard).toEqual({ min: 50, median: 50, max: 50, count: 1 });
    expect(component.domain()).toEqual({ min: 0, max: 100 });
    expect(component.position(25)).toBe(25);
    expect(fixture.nativeElement.textContent).toContain('10 / 25 / 40');
  });

  it('excludes missing values, reports empty runs and keeps full results separate', () => {
    fixture.componentRef.setInput('results', [
      result('30k_ai_dfg', 10), result('50k_concat_dfg', undefined),
      result('30k_ai_gfsm', NaN),
    ]);
    fixture.componentRef.setInput('fullResults', [
      result('30k_ai_dfg', 80), result('50k_concat_dfg', 100),
    ]);
    fixture.componentRef.setInput('includeFull', true);
    fixture.detectChanges();

    const rows = component.rows();
    expect(rows[0].standard).toEqual({ min: 10, median: 10, max: 10, count: 1 });
    expect(rows[0].standardMissing).toBe(1);
    expect(rows[0].full).toEqual({ min: 80, median: 90, max: 100, count: 2 });
    expect(rows[1].standard).toBeNull();
    expect(rows[1].standardMissing).toBe(1);
    expect(rows[1].full).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('N/A');
    expect(fixture.nativeElement.textContent).toContain('1 missing metric value');
    fixture.componentRef.setInput('includeFull', false);
    fixture.detectChanges();
    expect(component.rows()[0].full).toBeNull();
  });

  it('recomputes when filtered results or metrics change and expands the domain', () => {
    const low = result('30k_ai_all', -20);
    const high = result('80k_concat_all', 140);
    low.CMod = 42;
    high.CMod = 20;
    fixture.componentRef.setInput('results', [low, high]);
    fixture.detectChanges();
    expect(component.domain()).toEqual({ min: -20, max: 140 });
    expect(component.position(-20)).toBe(0);
    expect(component.position(140)).toBe(100);
    fixture.componentRef.setInput('results', [low]);
    fixture.componentRef.setInput('metric', 'CMod');
    fixture.detectChanges();
    expect(component.rows()[0].standard).toEqual({ min: 42, median: 42, max: 42, count: 1 });
    expect(component.domain()).toEqual({ min: 0, max: 100 });
    fixture.componentRef.setInput('results', []);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No LLM configurations or references');
  });

  it('displays references independently, handles missing values, and includes them in the domain', () => {
    const reference = (tool: string, strategy: string, value: number | undefined) =>
      Object.assign(result(strategy, value, 'literature'), { tool });
    const groundTruth = reference('GROUND_TRUTH', 'default', 120);
    const business = reference('MONO2MICRO', 'business', -10);
    const natural = reference('MONO2MICRO', 'natural', undefined);
    fixture.componentRef.setInput('results', [groundTruth, business, natural, result('30k_ai_dfg', 40)]);
    fixture.componentRef.setInput('includeFull', true);
    fixture.detectChanges();

    expect(component.references()).toEqual([
      { key: groundTruth.configKey, label: 'Ground Truth', value: 120 },
      { key: business.configKey, label: 'MONO2MICRO (business)', value: -10 },
      { key: natural.configKey, label: 'MONO2MICRO (natural)', value: null },
    ]);
    expect(component.domain()).toEqual({ min: -10, max: 120 });
    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelectorAll('.reference-row')).toHaveLength(3);
    expect(host.querySelectorAll('.reference-marker')).toHaveLength(2);
    expect(host.querySelectorAll('.reference-row')[2].textContent).toContain('N/A');
    expect(component.rows()[0].standard?.count).toBe(1);

    fixture.componentRef.setInput('results', [groundTruth]);
    fixture.detectChanges();
    expect(component.rows()).toEqual([]);
    expect(host.querySelectorAll('.reference-row')).toHaveLength(1);
    expect(host.textContent).toContain('Ground Truth');
  });
});
