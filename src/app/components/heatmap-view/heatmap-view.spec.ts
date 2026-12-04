import { ComponentFixture, TestBed } from '@angular/core/testing';
import { METRICS, Result } from '../../models/result.model';
import { HeatmapView } from './heatmap-view';

describe('HeatmapView', () => {
  let fixture: ComponentFixture<HeatmapView>;
  let component: HeatmapView;

  const makeResult = (strategy: string, value: number, caseStudy = 'demo', tool = 'LLM: Test') =>
    Object.assign(new Result(), {
      caseStudy, tool, strategy, comparisonGroup: 'llm',
      ...Object.fromEntries(METRICS.map(metric => [metric, value])),
    });

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HeatmapView] }).compileComponents();
    fixture = TestBed.createComponent(HeatmapView);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('caseStudy', 'demo');
    fixture.componentRef.setInput('tool', 'LLM: Test');
    fixture.componentRef.setInput('metrics', [...METRICS]);
  });

  it('uses the matching unfiltered baseline for every metric, chunk and aggregation', () => {
    const data = [
      makeResult('30k_ai', 10),
      makeResult('30k_ai_gfsm', 15),
      makeResult('30k_concat', 20),
      makeResult('30k_concat_dfg', 17),
      makeResult('50k_ai', 30),
      makeResult('50k_ai_all', 35),
      makeResult('30k_ai', 999, 'other'),
      makeResult('30k_ai', 999, 'demo', 'LLM: Other'),
    ];
    fixture.componentRef.setInput('results', data);
    fixture.componentRef.setInput('selectedConfigs', data.filter(r => /_(gfsm|dfg|all)$/.test(r.strategy)).map(r => r.configKey));
    fixture.detectChanges();

    const charts = component.chunks();
    expect(charts.map(chart => chart.chunk)).toEqual(['30k', '50k']);
    expect(charts[0].families.map(family => family.name)).toEqual(['ai', 'concat']);
    expect(charts[0].families[0].rows[0].cells.map(cell => cell.delta)).toEqual(METRICS.map(() => 5));
    expect(charts[0].families[1].rows[0].cells.map(cell => cell.delta)).toEqual(METRICS.map(() => -3));
    expect(charts[1].families[0].rows[0].cells[0].delta).toBe(5);
    expect(fixture.nativeElement.querySelectorAll('table')).toHaveLength(3);
  });

  it('reports missing values and missing baselines', () => {
    const baseline = makeResult('30k_ai', 10);
    const variant = makeResult('30k_ai_split_miner', 13);
    variant.CMod = undefined!;
    const missingBaseline = makeResult('30k_concat_all', 8);
    fixture.componentRef.setInput('results', [baseline, variant, missingBaseline]);
    fixture.componentRef.setInput('selectedConfigs', [variant.configKey, missingBaseline.configKey]);
    fixture.componentRef.setInput('metrics', ['CiD', 'CMod']);
    fixture.detectChanges();

    const families = component.chunks()[0].families;
    expect(families[0].rows[0].cells.map(cell => cell.delta)).toEqual([3, null]);
    expect(families[1].rows[0].cells.map(cell => cell.delta)).toEqual([null, null]);
    expect(fixture.nativeElement.textContent).toContain('N/A');
    expect(fixture.nativeElement.textContent).not.toContain('Full integration test');
  });

  it('filters variants and metrics and uses a stable capped color scale', () => {
    const baseline = makeResult('80k_ai', 10);
    const gfsm = makeResult('80k_ai_gfsm', 12);
    const dfg = makeResult('80k_ai_dfg', 11);
    fixture.componentRef.setInput('results', [baseline, gfsm, dfg]);
    fixture.componentRef.setInput('selectedConfigs', [gfsm.configKey]);
    fixture.componentRef.setInput('metrics', ['DI']);
    fixture.detectChanges();

    expect(component.chunks()[0].families[0].rows.map(row => row.key)).toEqual(['gfsm']);
    expect(component.chunks()[0].families[0].rows[0].cells).toEqual([{ metric: 'DI', delta: 2 }]);
    expect(component.color(100)).toBe(component.color(120));
    expect(component.color(-100)).toBe(component.color(-120));
    expect(component.color(-100)).not.toBe(component.color(100));
    expect(component.color(-100)).toBe('hsl(28, 100%, 57%)');
    expect(component.color(100)).toBe('hsl(211, 100%, 57%)');
    expect(component.color(-6.25)).toBe('hsl(28, 50%, 77%)');
    expect(component.color(6.25)).toBe('hsl(211, 50%, 77%)');
    expect(component.color(0)).toBe('hsl(211, 0%, 97%)');
    expect(component.color(null)).not.toBe(component.color(0));
    expect(component.scaleGradient).toContain(`${component.color(-100)} 0%`);
    expect(component.scaleGradient).toContain(`${component.color(0)} 50%`);
    expect(component.scaleGradient).toContain(`${component.color(100)} 100%`);
    expect(fixture.nativeElement.querySelector('.scale-labels').textContent).not.toMatch(/\d/);
    expect(fixture.nativeElement.querySelector('.scale').getAttribute('aria-label')).toContain('orange, through zero, to plus 100 or higher in blue');
    fixture.componentRef.setInput('selectedConfigs', []);
    fixture.detectChanges();
    expect(component.chunks()).toEqual([]);
  });

  it('compares results with selected references even when those references are filtered out', () => {
    const baseline = makeResult('30k_ai', 10);
    const ai = makeResult('30k_ai_gfsm', 15);
    const concat = makeResult('30k_concat_dfg', 30);
    const reference = (tool: string, strategy: string, value: number, caseStudy = 'demo') =>
      Object.assign(makeResult(strategy, value, caseStudy, tool), { comparisonGroup: 'literature' });
    const groundTruth = reference('GROUND_TRUTH', 'default', 20);
    const business = reference('MONO2MICRO', 'business', 12);
    const natural = reference('MONO2MICRO', 'natural', 8);
    const other = reference('GROUND_TRUTH', 'default', 90, 'other');
    fixture.componentRef.setInput('results', [baseline, ai, concat, groundTruth, business, natural, other]);
    fixture.componentRef.setInput('selectedConfigs', [ai.configKey, concat.configKey]);
    fixture.componentRef.setInput('metrics', ['CiD', 'CMod']);
    fixture.detectChanges();

    expect(component.comparisonOptions().map(option => option.label)).toEqual([
      'Ground Truth', 'MONO2MICRO (business)', 'MONO2MICRO (natural)',
    ]);
    const select: HTMLSelectElement = fixture.nativeElement.querySelector('select');
    select.value = groundTruth.configKey;
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(component.chunks()[0].families[0].rows[0].cells.map(cell => cell.delta)).toEqual([-5, -5]);
    expect(component.chunks()[0].families[1].rows[0].cells.map(cell => cell.delta)).toEqual([10, 10]);
    expect(fixture.nativeElement.querySelector('caption').textContent).toContain('Ground Truth');
    component.comparisonKey.set(business.configKey);
    fixture.detectChanges();
    expect(component.chunks()[0].families[0].rows[0].cells[0].delta).toBe(3);
    business.CMod = undefined!;
    fixture.componentRef.setInput('results', [baseline, ai, concat, groundTruth, business, natural, other]);
    fixture.detectChanges();
    expect(component.chunks()[0].families[0].rows[0].cells[1].delta).toBeNull();
    component.comparisonKey.set('baseline');
    fixture.detectChanges();
    expect(component.chunks()[0].families[0].rows[0].cells[0].delta).toBe(5);
  });

  it('reports an unavailable selected reference without substituting a baseline or another repository', () => {
    const baseline = makeResult('30k_ai', 10);
    const variant = makeResult('30k_ai_all', 15);
    const reference = Object.assign(makeResult('default', 20, 'other', 'GROUND_TRUTH'), { comparisonGroup: 'literature' });
    fixture.componentRef.setInput('results', [baseline, variant, reference]);
    fixture.componentRef.setInput('selectedConfigs', [variant.configKey]);
    component.comparisonKey.set(reference.configKey);
    fixture.detectChanges();
    expect(component.chunks()[0].families[0].rows[0].cells[0].delta).toBeNull();
    expect(fixture.nativeElement.querySelector('[role=status]').textContent).toContain('Ground Truth is not available for demo');
    expect(fixture.nativeElement.querySelector('tbody').textContent).toContain('N/A');
    fixture.componentRef.setInput('caseStudy', 'other');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role=status]')).toBeNull();
  });

  it('subtracts independently filtered medians across models, chunks and aggregations for each repository', () => {
    const data = [
      makeResult('30k_ai', 10, 'demo', 'A'),
      makeResult('30k_ai_gfsm', 12, 'demo', 'A'),
      makeResult('50k_concat', 20, 'demo', 'A'),
      makeResult('50k_concat_gfsm', 26, 'demo', 'A'),
      makeResult('30k_ai', 50, 'demo', 'B'),
      makeResult('30k_ai_gfsm', 60, 'demo', 'B'),
      makeResult('30k_ai_dfg', 30, 'demo', 'B'),
      makeResult('80k_ai_all', 12, 'demo', 'B'),
      makeResult('30k_ai', 100, 'other', 'A'),
      makeResult('30k_ai_gfsm', 97, 'other', 'A'),
    ];
    data[2].CMod = undefined!;
    fixture.componentRef.setInput('results', data);
    fixture.componentRef.setInput('selectedConfigs', data.map(result => result.configKey));
    fixture.componentRef.setInput('summary', true);
    fixture.componentRef.setInput('caseStudies', ['demo', 'other']);
    fixture.componentRef.setInput('metrics', ['CiD', 'CMod']);
    fixture.detectChanges();

    const charts = component.summaryCharts();
    expect(charts[0].rows.map(row => row.key)).toEqual(['gfsm', 'dfg', 'all']);
    expect(charts[0].rows[0].cells).toEqual([
      { metric: 'CiD', delta: 6, median: 26, referenceMedian: 20, count: 3, referenceCount: 3 },
      { metric: 'CMod', delta: -4, median: 26, referenceMedian: 30, count: 3, referenceCount: 2 },
    ]);
    expect(charts[0].rows[1].cells[0].delta).toBe(10);
    expect(charts[0].rows[2].cells[0].delta).toBe(-8);
    expect(charts[1].rows[0].cells[0].delta).toBe(-3);
    expect(fixture.nativeElement.querySelectorAll('table')).toHaveLength(2);
    expect(fixture.nativeElement.querySelector('td').getAttribute('title')).toBe('Variant median: 26.0 (n=3); reference median: 20.0 (n=3)');
    expect(fixture.nativeElement.textContent).not.toContain('No matching LLM configurations for the selected filters.');

    fixture.componentRef.setInput('selectedConfigs', [data[1].configKey, data[3].configKey]);
    fixture.detectChanges();
    expect(component.summaryCharts()[0].rows[0].cells[0]).toEqual({
      metric: 'CiD', delta: null, median: 19, referenceMedian: null, count: 2, referenceCount: 0,
    });
    fixture.componentRef.setInput('selectedConfigs', [data[0].configKey, data[1].configKey, data[3].configKey]);
    fixture.detectChanges();
    expect(component.summaryCharts()[0].rows[0].cells[0].delta).toBe(9);
  });

  it('uses the selected literature reference for each repository and reports unavailable references', () => {
    const variant = makeResult('30k_ai_gfsm', 15, 'demo', 'A');
    const otherVariant = makeResult('30k_ai_gfsm', 80, 'other', 'A');
    const reference = Object.assign(makeResult('default', 20, 'demo', 'GROUND_TRUTH'), { comparisonGroup: 'literature' });
    fixture.componentRef.setInput('results', [variant, otherVariant, reference]);
    fixture.componentRef.setInput('selectedConfigs', [variant.configKey]);
    fixture.componentRef.setInput('summary', true);
    fixture.componentRef.setInput('caseStudies', ['demo', 'other']);
    fixture.componentRef.setInput('metrics', ['CiD']);
    component.comparisonKey.set(reference.configKey);
    fixture.detectChanges();

    expect(component.summaryCharts()[0].rows[0].cells[0]).toEqual({
      metric: 'CiD', delta: -5, median: 15, referenceMedian: 20, count: 1, referenceCount: 1,
    });
    expect(component.summaryCharts()[1].rows[0].cells[0]).toEqual({
      metric: 'CiD', delta: null, median: 80, referenceMedian: null, count: 1, referenceCount: 0,
    });
    expect(fixture.nativeElement.querySelector('[role=status]').textContent).toContain('Ground Truth is not available for other');
    expect(fixture.nativeElement.querySelectorAll('tbody')[1].textContent).toContain('N/A');
  });

  it('shows JPetStore MoJoFM differences between medians rather than the median of paired differences', () => {
    const baselines = [38.1, 38.1, 38.1, 33.3, 38.1, 33.3, 38.1, 38.1, 38.1, 33.3, 38.1, 33.3];
    const gfsm = [38.1, 42.9, 33.3, 33.3, 33.3, 38.1, 33.3, 38.1, 33.3, 33.3, 33.3, 38.1];
    const all = [38.1, 33.3, 38.1, 33.3, 38.1, 33.3, 38.1, 33.3, 38.1, 33.3, 38.1, 33.3];
    const data = baselines.flatMap((value, index) => {
      const tool = index < 6 ? 'LLM: Deepseek 32 Terminus' : 'LLM: Glm 46';
      const chunk = ['30k', '50k', '80k'][Math.floor(index % 6 / 2)];
      const mode = index % 2 ? 'concat' : 'ai';
      return [
        makeResult(`${chunk}_${mode}`, value, 'JPetStore', tool),
        makeResult(`${chunk}_${mode}_gfsm`, gfsm[index], 'JPetStore', tool),
        makeResult(`${chunk}_${mode}_all`, all[index], 'JPetStore', tool),
      ];
    });
    fixture.componentRef.setInput('results', data);
    fixture.componentRef.setInput('selectedConfigs', data.map(result => result.configKey));
    fixture.componentRef.setInput('summary', true);
    fixture.componentRef.setInput('caseStudies', ['JPetStore']);
    fixture.componentRef.setInput('metrics', ['MoJoFM']);
    fixture.detectChanges();

    const rows = component.summaryCharts()[0].rows;
    expect(rows[0].cells[0].median).toBe(33.3);
    expect(rows[0].cells[0].referenceMedian).toBe(38.1);
    expect(rows[0].cells[0].delta).toBeCloseTo(-4.8);
    expect(rows[1].cells[0].median).toBeCloseTo(35.7);
    expect(rows[1].cells[0].delta).toBeCloseTo(-2.4);
    expect(fixture.nativeElement.querySelector('tbody').textContent).toContain('-4.8');
    expect(fixture.nativeElement.querySelector('tbody').textContent).toContain('-2.4');
  });
});
