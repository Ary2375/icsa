import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Result } from '../../models/result.model';
import { GeneralSummaryView } from './general-summary-view';
import { By } from '@angular/platform-browser';
import { OnlyCoverageView } from '../only-coverage-view/only-coverage-view';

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
    expect(fixture.nativeElement.querySelector('.missing').getAttribute('title')).toContain('N/A');
    expect(fixture.nativeElement.querySelector('details')).toBeNull();
    expect(fixture.nativeElement.querySelector('p:not([role=status])')).toBeNull();
  });

  it('uses only model names in bar titles, heatmap rows and accessible labels in both modes', () => {
    const variants = [
      ['gfsm', 'only_gfsm', 'GFSM'],
      ['dfg', 'only_dfg', 'DFG'],
      ['inductive_miner', 'only_inductive_miner', 'Inductive Miner'],
      ['split_miner', 'only_split_miner', 'Split Miner'],
      ['all', 'only_behavior', 'All behavioral models'],
    ];
    fixture.componentRef.setInput('results', variants.flatMap(([variant, only]) => [
      llm('demo', 'A', `30k_ai_${variant}`, 20),
      llm('demo', 'A', `30k_ai_${only}`, 10),
    ]));
    const host: HTMLElement = fixture.nativeElement;
    for (const only of [false, true]) {
      fixture.componentRef.setInput('only', only);
      fixture.detectChanges();
      const titles = variants.map(([, , label]) => label);
      expect([...host.querySelectorAll('.variant-group > h3')].map(title => title.textContent?.trim()))
        .toEqual(titles);
      expect([...host.querySelectorAll('.plot-scroll')].map(plot => plot.getAttribute('aria-label')))
        .toEqual(titles.map(title => `${title} CiD chart`));
    }
    expect(host.querySelector('.only-heatmap tbody th')?.textContent?.trim())
      .toBe('GFSM');
    expect(host.querySelector('.legend')?.textContent).toContain('State of the art');
    expect(host.querySelector('.legend')?.textContent).toContain('Ground Truth');
  });

  it('summarizes only and matching configurations with equal repository weight across selected LLMs', () => {
    const data = [
      llm('demo', 'A', '30k_ai_only_gfsm', 10),
      llm('demo', 'A', '50k_concat_only_gfsm', 30),
      llm('demo', 'A', '30k_ai_gfsm', 40),
      llm('demo', 'A', '80k_concat_gfsm', 60),
      llm('demo', 'B', '30k_ai_only_gfsm', 80),
      llm('demo', 'B', '30k_ai_gfsm', 90),
      llm('demo', 'A', '30k_ai', 999),
      llm('demo', 'A', '30k_ai_dfg', 999),
      llm('other', 'A', '30k_ai_only_gfsm', 5),
      llm('other', 'A', '30k_ai_gfsm', 15),
      reference('demo', 'DATACENTRIC', 'default', 20),
      reference('demo', 'MONO2MICRO', 'business', 30),
      reference('demo', 'MONO2MICRO', 'natural', 70),
      reference('demo', 'GROUND_TRUTH', 'default', 100),
    ];
    fixture.componentRef.setInput('results', data);
    fixture.componentRef.setInput('only', true);
    fixture.detectChanges();

    expect(component.groups().map(group => group.key)).toEqual(['only_gfsm']);
    const a = component.groups()[0].charts[0];
    expect(a.repositories[0].matching).toEqual({ min: 15, median: 37.5, max: 60, count: 2 });
    expect(a.repositories[0].series.map(series => series.distribution)).toEqual([
      { min: 5, median: 17.5, max: 30, count: 2 },
      { min: 30, median: 30, max: 30, count: 1 },
      { min: 100, median: 100, max: 100, count: 1 },
    ]);
    expect(a.repositories).toHaveLength(1);
    expect(a.sourceRepositories[0].series[0].distribution?.count).toBe(3);
    expect(a.sourceRepositories[1].series[0].distribution?.median).toBe(5);
    expect(component.onlyHeatmaps()[0].rows.map(row => row.cells[0].delta)).toEqual([-20]);
    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelectorAll('.only-heatmap')).toHaveLength(1);
    expect(host.querySelector('.only-heatmap td')?.textContent?.trim()).toBe('-20.0');
    expect(host.querySelector('.only-heatmap td')?.getAttribute('title')).toBe('Only median: 17.5 (n=2, missing=0); static + matching model median: 37.5 (n=2, missing=0)');
    expect(host.querySelectorAll('.chart .slot')).toHaveLength(6);
    expect([...host.querySelectorAll('.chart .repo-label')].map(label => label.textContent?.trim()))
      .toEqual(['demo', 'other']);
    const bars = host.querySelectorAll('.chart .repository:first-child .bar');
    expect(bars[0].getAttribute('title')).toBe('Behavioral model only: median 30, min 10, max 80, n=3, missing=0');
    expect(host.querySelector('.chart .repository:nth-child(2) .bar')?.getAttribute('title'))
      .toBe('Behavioral model only: median 5, min 5, max 5, n=1, missing=0');
    expect(host.querySelector('details')).toBeNull();
    expect(host.querySelector('.chart table')).toBeNull();
    expect(fixture.nativeElement.querySelectorAll('.chart')).toHaveLength(1);
  });

  it('replaces coverage heatmaps and meters with one scatter while retaining metric heatmaps and bars', () => {
    const data = [Object.assign(llm('demo', 'A', '30k_ai_only_gfsm', 20), { observedEntitiesPercent: 40 })];
    fixture.componentRef.setInput('results', data);
    fixture.componentRef.setInput('only', true);
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelectorAll('app-only-coverage-view')).toHaveLength(1);
    const scatter: OnlyCoverageView = fixture.debugElement.query(By.directive(OnlyCoverageView)).componentInstance;
    expect(scatter.buildData().datasets[0].data).toEqual([{ x: 40, y: 20 }]);
    expect(host.querySelectorAll('.only-heatmap')).toHaveLength(1);
    expect(host.querySelectorAll('.chart')).toHaveLength(1);
    expect(host.querySelector('.coverage-heatmap, .coverage-indicator, [role=meter]')).toBeNull();
    fixture.componentRef.setInput('only', false);
    fixture.detectChanges();
    expect(host.querySelector('app-only-coverage-view')).toBeNull();
  });

  it('uses experiment extremes for only bar scales while retaining aggregated heatmap medians', () => {
    fixture.componentRef.setInput('only', true);
    fixture.componentRef.setInput('results', [
      llm('demo', 'A', '30k_ai_only_gfsm', -40),
      llm('demo', 'A', '50k_ai_only_gfsm', 10),
      llm('demo', 'A', '80k_ai_only_gfsm', 180),
      llm('demo', 'A', '30k_ai_gfsm', 20),
      llm('other', 'A', '30k_ai_only_gfsm', 30),
      llm('other', 'A', '30k_ai_gfsm', 40),
    ]);
    fixture.detectChanges();
    const chart = component.groups()[0].charts[0];
    expect(chart.min).toBe(-40);
    expect(chart.max).toBe(180);
    expect(component.position(chart, -40)).toBe(0);
    expect(component.position(chart, 180)).toBe(100);
    expect(component.onlyHeatmaps()[0].rows[0].cells[0].delta).toBe(-10);
    expect(chart.sourceRepositories[0].series[0].distribution)
      .toEqual({ min: -40, median: 10, max: 180, count: 3 });
  });

  it('maps all five only variants and preserves unavailable, zero and negative values', () => {
    const pairs = [
      ['only_gfsm', 'gfsm'],
      ['only_dfg', 'dfg'],
      ['only_inductive_miner', 'inductive_miner'],
      ['only_split_miner', 'split_miner'],
      ['only_behavior', 'all'],
    ];
    const data = pairs.flatMap(([only, matching], index) => [
      llm('demo', 'A', `30k_ai_${only}`, index === 0 ? undefined : index === 1 ? -10 : 0),
      llm('demo', 'A', `50k_concat_${matching}`, 20 + index),
    ]);
    fixture.componentRef.setInput('only', true);
    fixture.componentRef.setInput('results', data);
    fixture.detectChanges();
    expect(component.groups().map(group => group.key)).toEqual(pairs.map(([only]) => only));
    const charts = component.groups().map(group => group.charts[0]);
    expect(charts.map(chart => chart.repositories[0].matching?.median)).toEqual([20, 21, 22, 23, 24]);
    expect(charts[0].repositories[0].series[0].missing).toBe(2);
    expect(charts[1].min).toBe(-10);
    expect(charts[2].repositories[0].series[0].distribution?.median).toBe(0);
    expect(component.onlyHeatmaps()[0].rows.map(row => row.cells[0].delta)).toEqual([null, -31, -22, -23, -24]);
    expect(component.groups()[4].label).toBe('All behavioral models');
  });

  it('does not reinstate filtered matching configurations or references and handles empty only selections', () => {
    fixture.componentRef.setInput('only', true);
    fixture.componentRef.setInput('results', [
      llm('demo', 'A', '30k_ai_only_gfsm', 15),
      llm('demo', 'B', '30k_ai_gfsm', 999),
      llm('other', 'A', '30k_ai_gfsm', 999),
    ]);
    fixture.detectChanges();
    expect(component.groups()).toHaveLength(1);
    const series = component.groups()[0].charts[0].repositories[0].series;
    expect(series.map(item => item.distribution?.median ?? null)).toEqual([15, null, null]);
    expect(component.onlyHeatmaps()[0].rows[0].cells[0].delta).toBeNull();
    fixture.componentRef.setInput('metrics', []);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Select at least one metric');
    fixture.componentRef.setInput('metrics', ['CiD']);
    fixture.componentRef.setInput('results', [llm('demo', 'A', '30k_ai_gfsm', 10)]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No behavioral-only configurations');
  });

  it('uses differences of independent medians in only heatmaps and preserves zero and positive deltas', () => {
    fixture.componentRef.setInput('only', true);
    fixture.componentRef.setInput('metrics', ['CiD', 'CMod']);
    const data = [
      llm('demo', 'A', '30k_ai_only_gfsm', 20),
      llm('demo', 'A', '50k_ai_only_gfsm', 20),
      llm('demo', 'A', '80k_ai_only_gfsm', 110),
      llm('demo', 'A', '30k_ai_gfsm', 10),
      llm('demo', 'A', '50k_ai_gfsm', 100),
      llm('demo', 'A', '80k_ai_gfsm', 100),
      llm('demo', 'A', '30k_ai_only_dfg', 30),
      llm('demo', 'A', '30k_ai_dfg', 10),
      llm('demo', 'A', '30k_ai_only_split_miner', 0),
      llm('demo', 'A', '30k_ai_split_miner', 0),
    ];
    fixture.componentRef.setInput('results', data);
    fixture.detectChanges();
    const rows = component.onlyHeatmaps()[0].rows;
    expect(rows.map(row => row.cells[0].delta)).toEqual([-80, 20, 0]);
    expect(rows.every(row => row.cells[1].delta === null)).toBe(true);
    expect(component.color(120)).toBe(component.color(100));
    expect(component.color(-120)).toBe(component.color(-100));
    const cells = fixture.nativeElement.querySelectorAll('.only-heatmap:first-of-type > .table-scroll td');
    expect(cells[2].textContent.trim()).toBe('+20.0');
    expect(cells[4].textContent.trim()).toBe('0.0');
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
