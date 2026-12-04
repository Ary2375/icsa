import { afterNextRender, Component, computed, DestroyRef, effect, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { Chart, ChartData, Legend, LinearScale, PointElement, PointStyle, ScatterController, Tooltip } from 'chart.js';
import { Metric, Result } from '../../models/result.model';
import { parseThesisStrategy } from '../../utils/experiment-selection';
import { metricDistribution } from '../../utils/metric-distribution';

Chart.register(ScatterController, LinearScale, PointElement, Legend, Tooltip);

const COLORS = ['#b36200', '#236fa1', '#30794a', '#8553ac', '#53636e'];
const SHAPES: { style: PointStyle; symbol: string }[] = [
  { style: 'circle', symbol: '\u25cf' },
  { style: 'rect', symbol: '\u25a0' },
  { style: 'triangle', symbol: '\u25b2' },
  { style: 'rectRot', symbol: '\u25c6' },
  { style: 'crossRot', symbol: '\u00d7' },
  { style: 'star', symbol: '\u2605' },
];

@Component({
  selector: 'app-only-coverage-view',
  templateUrl: './only-coverage-view.html',
  styleUrl: './only-coverage-view.scss',
})
export class OnlyCoverageView {
  readonly results = input<Result[]>([]);
  readonly caseStudies = input<string[]>([]);
  readonly metrics = input<Metric[]>([]);
  readonly models = input<{ key: string; label: string }[]>([]);
  readonly selectedMetric = signal('');
  readonly metric = computed(() => this.metrics().find(metric => metric === this.selectedMetric()) ?? this.metrics()[0]);
  readonly repositories = computed(() => this.caseStudies().map((name, index) => ({
    name, ...SHAPES[index % SHAPES.length],
  })));
  readonly series = computed(() => this.models().map((model, index) => ({
    ...model,
    color: COLORS[index % COLORS.length],
    points: this.repositories().flatMap(repository => {
      const metric = this.metric();
      if (!metric) return [];
      const samples = this.results().filter(result => result.comparisonGroup === 'llm' &&
        result.caseStudy === repository.name && parseThesisStrategy(result.strategy)?.variant === model.key);
      const coverage = metricDistribution(samples, 'observedEntitiesPercent');
      const value = metricDistribution(samples, metric);
      if (!coverage || !value) return [];
      return [{
        repository, coverage, value,
        coverageMissing: samples.length - coverage.count,
        metricMissing: samples.length - value.count,
      }];
    }),
  })));
  readonly pointCount = computed(() => this.series().reduce((sum, series) => sum + series.points.length, 0));
  readonly missingCount = computed(() => this.models().length * this.caseStudies().length - this.pointCount());
  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly rendered = signal(false);
  private chart?: Chart<'scatter'>;

  buildData(): ChartData<'scatter'> {
    return {
      datasets: this.series().map(series => ({
        label: series.label,
        data: series.points.map(point => ({ x: point.coverage.median, y: point.value.median })),
        backgroundColor: series.color,
        borderColor: series.color,
        pointStyle: series.points.map(point => point.repository.style),
        pointRadius: 7,
        pointHoverRadius: 9,
      })),
    };
  }

  tooltip(datasetIndex: number, dataIndex: number): string[] {
    const series = this.series()[datasetIndex];
    const point = series.points[dataIndex];
    const format = (value: number) => Number(value.toFixed(2));
    return [
      `${series.label} · ${point.repository.name}`,
      `Coverage: ${format(point.coverage.median)}% (min ${format(point.coverage.min)}, max ${format(point.coverage.max)}, n=${point.coverage.count}, missing=${point.coverageMissing})`,
      `${this.metric()}: ${format(point.value.median)} (min ${format(point.value.min)}, max ${format(point.value.max)}, n=${point.value.count}, missing=${point.metricMissing})`,
    ];
  }

  constructor() {
    afterNextRender(() => this.rendered.set(true));
    effect(() => {
      if (!this.rendered()) return;
      const canvas = this.canvas();
      const data = this.buildData();
      const metric = this.metric();
      this.chart?.destroy();
      this.chart = undefined;
      if (!canvas || !metric) return;
      const values = this.series().flatMap(series => series.points.map(point => point.value.median));
      this.chart = new Chart<'scatter'>(canvas.nativeElement, {
        type: 'scatter',
        data,
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'bottom' },
            tooltip: { callbacks: { label: context => this.tooltip(context.datasetIndex, context.dataIndex) } },
          },
          scales: {
            x: { min: 0, max: 120, title: { display: true, text: 'Entity coverage (%)' } },
            y: { min: Math.min(0, ...values), max: Math.max(120, ...values), title: { display: true, text: metric } },
          },
        },
      });
    });
    inject(DestroyRef).onDestroy(() => this.chart?.destroy());
  }
}
