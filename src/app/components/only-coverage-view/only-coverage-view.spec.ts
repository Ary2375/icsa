import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { Result } from '../../models/result.model';
import { OnlyCoverageView } from './only-coverage-view';

const spies = vi.hoisted(() => ({ create: vi.fn(), destroy: vi.fn() }));
vi.mock('chart.js', () => ({
  Legend: {}, LinearScale: {}, PointElement: {}, ScatterController: {}, Tooltip: {},
  Chart: class {
    static register() {}
    constructor(...args: unknown[]) { spies.create(...args); }
    destroy() { spies.destroy(); }
  },
}));

describe('OnlyCoverageView', () => {
  let fixture: ComponentFixture<OnlyCoverageView>;
  const make = (repo: string, coverage: number | null | undefined, value: number | undefined, strategy = '30k_ai_only_gfsm') =>
    Object.assign(new Result(), {
      caseStudy: repo, tool: 'LLM: Test', strategy, comparisonGroup: 'llm',
      observedEntitiesPercent: coverage, CiD: value, CMod: value === undefined ? undefined : value * 2,
    });

  beforeEach(async () => {
    vi.clearAllMocks();
    await TestBed.configureTestingModule({ imports: [OnlyCoverageView] }).compileComponents();
    fixture = TestBed.createComponent(OnlyCoverageView);
    fixture.componentRef.setInput('models', [{ key: 'only_gfsm', label: 'GFSM' }, { key: 'only_behavior', label: 'All' }]);
    fixture.componentRef.setInput('caseStudies', ['demo', 'other']);
    fixture.componentRef.setInput('metrics', ['CiD', 'CMod']);
  });

  it('plots independent repository medians, pooling selected experiments but excluding static and literature data', () => {
    fixture.componentRef.setInput('results', [
      make('demo', 0, 10), make('demo', 40, 30, '50k_concat_only_gfsm'),
      make('demo', 100, 80, '80k_ai_only_gfsm'),
      make('demo', null, 100), make('demo', undefined, undefined), make('demo', NaN, NaN),
      make('other', 0, -10),
      make('demo', 99, 999, '30k_ai_gfsm'),
      Object.assign(make('demo', 100, 999), { comparisonGroup: 'literature' }),
      make('demo', 100, 150, '30k_ai_only_behavior'),
    ]);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    expect(component.buildData().datasets.map(dataset => dataset.data)).toEqual([
      [{ x: 40, y: 55 }, { x: 0, y: -10 }],
      [{ x: 100, y: 150 }],
    ]);
    expect(component.series()[0].points[0].coverage).toEqual({ min: 0, median: 40, max: 100, count: 3 });
    expect(component.series()[0].points[0].metricMissing).toBe(2);
    expect(component.tooltip(0, 0)).toEqual([
      'GFSM · demo',
      'Coverage: 40% (min 0, max 100, n=3, missing=3)',
      'CiD: 55 (min 10, max 100, n=4, missing=2)',
    ]);
    expect(component.buildData().datasets[0].pointStyle).toEqual(['circle', 'rect']);
    expect(component.missingCount()).toBe(1);
    expect(fixture.nativeElement.querySelectorAll('canvas')).toHaveLength(1);
    expect(fixture.nativeElement.querySelector('[role=status]').textContent).toContain('1 model/repository');
    expect(spies.create.mock.calls.at(-1)?.[1].options.scales).toMatchObject({
      x: { min: 0, max: 120 }, y: { min: -10, max: 150 },
    });
  });

  it('updates the one plot through metric selection, filters and lifecycle', () => {
    fixture.componentRef.setInput('results', [make('demo', 50, 20), make('other', 80, 40)]);
    fixture.detectChanges();
    const select: HTMLSelectElement = fixture.nativeElement.querySelector('select');
    select.value = 'CMod';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    const component = fixture.componentInstance;
    expect(component.metric()).toBe('CMod');
    expect(component.buildData().datasets[0].data).toEqual([{ x: 50, y: 40 }, { x: 80, y: 80 }]);
    expect(spies.create.mock.calls.at(-1)?.[1].options.scales).toMatchObject({
      x: { min: 0, max: 120 }, y: { min: 0, max: 120 },
    });
    expect(fixture.nativeElement.querySelectorAll('canvas')).toHaveLength(1);
    fixture.componentRef.setInput('results', [make('other', 80, 40)]);
    fixture.componentRef.setInput('caseStudies', ['other']);
    fixture.componentRef.setInput('metrics', ['CiD']);
    fixture.detectChanges();
    expect(component.metric()).toBe('CiD');
    expect(component.buildData().datasets[0].data).toEqual([{ x: 80, y: 40 }]);
    expect(spies.destroy).toHaveBeenCalled();
    const count = spies.destroy.mock.calls.length;
    fixture.destroy();
    expect(spies.destroy.mock.calls.length).toBe(count + 1);
  });

  it('does not replace missing coverage or metric values with zeros and handles empty metric selections', () => {
    fixture.componentRef.setInput('results', [make('demo', null, 50), make('other', 80, undefined)]);
    fixture.detectChanges();
    expect(fixture.componentInstance.pointCount()).toBe(0);
    expect(fixture.nativeElement.querySelector('canvas')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('No Only configurations with both coverage and metric data');
    fixture.componentRef.setInput('metrics', []);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Select at least one metric');
    expect(fixture.nativeElement.querySelector('select')).toBeNull();
  });
});
