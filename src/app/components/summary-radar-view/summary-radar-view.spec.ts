import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { METRICS, Result } from '../../models/result.model';
import { SummaryRadarView } from './summary-radar-view';

const chartSpies = vi.hoisted(() => ({ create: vi.fn(), destroy: vi.fn() }));
vi.mock('chart.js', () => {
  return {
    Legend: {}, LineElement: {}, PointElement: {}, RadarController: {}, RadialLinearScale: {}, Tooltip: {},
    Chart: class {
      static register() {}
      constructor(...args: unknown[]) { chartSpies.create(...args); }
      destroy() { chartSpies.destroy(); }
    },
  };
});

describe('SummaryRadarView', () => {
  let fixture: ComponentFixture<SummaryRadarView>;
  const make = (caseStudy: string, strategy: string, value: number, tool = 'LLM: Test') =>
    Object.assign(new Result(), {
      caseStudy, strategy, tool, comparisonGroup: 'llm',
      ...Object.fromEntries(METRICS.map(metric => [metric, value])),
    });

  beforeEach(async () => {
    vi.clearAllMocks();
    await TestBed.configureTestingModule({ imports: [SummaryRadarView] }).compileComponents();
    fixture = TestBed.createComponent(SummaryRadarView);
    fixture.componentRef.setInput('caseStudies', ['demo', 'other']);
    fixture.componentRef.setInput('metrics', ['CiD', 'CMod', 'MoJoFM']);
  });

  it('gives each repository equal weight rather than pooling experiments', () => {
    const data = [
      make('demo', '30k_ai', 20), make('other', '30k_ai', 40),
      make('demo', '30k_ai_gfsm', 0), make('demo', '50k_concat_gfsm', 0),
      make('demo', '80k_ai_gfsm', 0, 'LLM: Other'), make('other', '30k_ai_gfsm', 100),
      make('demo', '30k_ai_only_gfsm', 999),
      Object.assign(make('demo', 'default', 999, 'GROUND_TRUTH'), { comparisonGroup: 'literature' }),
    ];
    fixture.componentRef.setInput('results', data);
    fixture.detectChanges();
    const series = fixture.componentInstance.series();
    expect(series.map(series => series.label)).toEqual(['Baseline', 'GFSM']);
    expect(series[0].cells[0].value).toBe(30);
    expect(series[1].cells[0].value).toBe(50);
    expect(series[1].cells[0].count).toBe(2);
    expect(series[1].cells[0].experiments).toBe(4);
    expect(series[1].cells[0].repositories.map(repository => repository.median)).toEqual([0, 100]);
    expect(fixture.componentInstance.buildData().datasets[1].data).toEqual([50, 50, 50]);
    expect(fixture.nativeElement.querySelectorAll('canvas')).toHaveLength(1);
    expect(fixture.nativeElement.querySelector('table')).toBeNull();
    expect(fixture.nativeElement.querySelector('details')).toBeNull();
    expect(fixture.nativeElement.querySelector('p:not([role=status])')).toBeNull();
  });

  it('excludes missing values per metric and repository, preserves zero and leaves null aggregates', () => {
    const first = make('demo', '30k_ai_dfg', 0);
    first.CMod = NaN;
    first.MoJoFM = undefined!;
    const second = make('other', '30k_ai_dfg', 100);
    second.CMod = Infinity;
    second.MoJoFM = undefined!;
    fixture.componentRef.setInput('results', [first, second]);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    expect(component.series()[0].cells.map(cell => cell.value)).toEqual([50, null, null]);
    expect(component.series()[0].cells[1].repositories[0]).toEqual({ name: 'demo', median: null, count: 0, missing: 1 });
    expect(component.buildData().datasets[0].spanGaps).toBe(false);
    expect(component.missingCells()).toBe(2);
    expect(fixture.nativeElement.textContent).toContain('N/A');
    expect(fixture.nativeElement.querySelector('[role=status]').textContent).toContain('2 series/metric combinations');
  });

  it('updates samples with filters and handles fewer than three metrics and empty inputs', () => {
    fixture.componentRef.setInput('results', [make('demo', '30k_ai_gfsm', 10), make('other', '30k_ai_gfsm', 90)]);
    fixture.detectChanges();
    fixture.componentRef.setInput('results', [make('demo', '30k_ai_gfsm', 10)]);
    fixture.componentRef.setInput('metrics', ['CiD']);
    fixture.detectChanges();
    expect(fixture.componentInstance.series()[0].cells[0].value).toBe(10);
    expect(fixture.componentInstance.series()[0].cells[0].count).toBe(1);
    expect(fixture.nativeElement.querySelector('canvas')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Select at least three metrics');
    expect(fixture.nativeElement.querySelector('table')).toBeNull();
    fixture.componentRef.setInput('results', []);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No matching baseline or behavioral configurations');
    fixture.componentRef.setInput('metrics', []);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Select at least one metric');
  });

  it('creates and destroys the chart on data changes and when the view is destroyed', async () => {
    fixture.componentRef.setInput('results', [make('demo', '30k_ai', 10)]);
    await fixture.whenStable();
    expect(chartSpies.create).toHaveBeenCalled();
    const count = chartSpies.destroy.mock.calls.length;
    fixture.componentRef.setInput('metrics', ['CiD']);
    await fixture.whenStable();
    expect(chartSpies.destroy.mock.calls.length).toBeGreaterThan(count);
    fixture.componentRef.setInput('metrics', ['CiD', 'CMod', 'MoJoFM']);
    await fixture.whenStable();
    const beforeDestroy = chartSpies.destroy.mock.calls.length;
    fixture.destroy();
    expect(chartSpies.destroy.mock.calls.length).toBe(beforeDestroy + 1);
  });

  it('expands the scale for out-of-range aggregates and retains the 0-100 range', () => {
    const result = make('demo', '30k_ai_all', -20);
    result.MoJoFM = 120;
    fixture.componentRef.setInput('results', [result]);
    fixture.detectChanges();
    expect(fixture.componentInstance.domain()).toEqual({ min: -20, max: 120 });
  });
});
