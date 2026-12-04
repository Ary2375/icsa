import { afterNextRender, Component, computed, DestroyRef, effect, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { Chart, ChartData, Legend, LineElement, PointElement, RadarController, RadialLinearScale, Tooltip } from 'chart.js';
import { Metric, Result } from '../../models/result.model';
import { parseThesisStrategy } from '../../utils/experiment-selection';
import { median, metricDistribution } from '../../utils/metric-distribution';

Chart.register(RadarController, RadialLinearScale, PointElement, LineElement, Legend, Tooltip);

const SERIES = [
  { key: '', label: 'Baseline', color: '#b93642', dash: [7, 4] },
  { key: 'gfsm', label: 'GFSM', color: '#b36200', dash: [] },
  { key: 'dfg', label: 'DFG', color: '#236fa1', dash: [3, 3] },
  { key: 'inductive_miner', label: 'Inductive Miner', color: '#30794a', dash: [9, 3] },
  { key: 'split_miner', label: 'Split Miner', color: '#8553ac', dash: [9, 3, 2, 3] },
  { key: 'all', label: 'All', color: '#53636e', dash: [2, 2] },
];

@Component({
  selector: 'app-summary-radar-view',
  templateUrl: './summary-radar-view.html',
  styleUrl: './summary-radar-view.scss',
})
export class SummaryRadarView {
  readonly results = input<Result[]>([]);
  readonly caseStudies = input<string[]>([]);
  readonly metrics = input<Metric[]>([]);
  readonly series = computed(() => {
    const results = this.results().filter(result => result.comparisonGroup === 'llm');
    return SERIES.flatMap(series => {
      const selected = results.filter(result => parseThesisStrategy(result.strategy)?.variant === series.key);
      if (!selected.length) return [];
      return [{
        ...series,
        cells: this.metrics().map(metric => {
          const repositories = this.caseStudies().map(name => {
            const samples = selected.filter(result => result.caseStudy === name);
            const distribution = metricDistribution(samples, metric);
            return {
              name, median: distribution?.median ?? null,
              count: distribution?.count ?? 0,
              missing: samples.length - (distribution?.count ?? 0),
            };
          });
          const values = repositories.map(repository => repository.median)
            .filter((value): value is number => value !== null);
          return {
            metric, value: median(values), repositories,
            count: values.length,
            experiments: repositories.reduce((sum, repository) => sum + repository.count, 0),
          };
        }),
      }];
    });
  });
  readonly missingCells = computed(() => this.series().flatMap(series => series.cells)
    .filter(cell => cell.count < this.caseStudies().length).length);
  readonly domain = computed(() => {
    const values = this.series().flatMap(series => series.cells)
      .map(cell => cell.value).filter((value): value is number => value !== null);
    return { min: Math.min(0, ...values), max: Math.max(100, ...values) };
  });
  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly rendered = signal(false);
  private chart?: Chart<'radar'>;

  buildData(): ChartData<'radar'> {
    return {
      labels: this.metrics(),
      datasets: this.series().map(series => ({
        label: series.label,
        data: series.cells.map(cell => cell.value),
        borderColor: series.color,
        backgroundColor: series.color,
        borderDash: series.dash,
        borderWidth: 2,
        pointRadius: 3,
        fill: false,
        spanGaps: false,
      })),
    };
  }

  constructor() {
    afterNextRender(() => this.rendered.set(true));
    effect(() => {
      if (!this.rendered()) return;
      const canvas = this.canvas();
      const data = this.buildData();
      const domain = this.domain();
      this.chart?.destroy();
      this.chart = undefined;
      if (!canvas) return;
      this.chart = new Chart<'radar'>(canvas.nativeElement, {
        type: 'radar',
        data,
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'bottom' },
            tooltip: {
              callbacks: {
                label: context => {
                  const series = this.series()[context.datasetIndex];
                  const cell = series.cells[context.dataIndex];
                  return `${series.label}: ${cell.value?.toFixed(2) ?? 'N/A'}; repositories ${cell.count}/${this.caseStudies().length}; valid experiments ${cell.experiments}`;
                },
              },
            },
          },
          scales: { r: { min: domain.min, max: domain.max } },
        },
      });
    });
    inject(DestroyRef).onDestroy(() => this.chart?.destroy());
  }
}
