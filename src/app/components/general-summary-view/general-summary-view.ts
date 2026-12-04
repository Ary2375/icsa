import { DecimalPipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { Metric, Result } from '../../models/result.model';
import { parseThesisStrategy } from '../../utils/experiment-selection';
import { metricDistribution, MetricDistribution } from '../../utils/metric-distribution';

const VARIANTS = [
  { key: 'gfsm', label: 'GFSM' },
  { key: 'dfg', label: 'DFG' },
  { key: 'inductive_miner', label: 'Inductive Miner' },
  { key: 'split_miner', label: 'Split Miner' },
  { key: 'all', label: 'All behavioral models' },
] as const;
const SERIES = [
  { key: 'baseline', label: 'Baseline' },
  { key: 'variant', label: 'Behavioral model' },
  { key: 'sota', label: 'State of the art' },
  { key: 'ground', label: 'Ground Truth' },
] as const;
type SeriesKey = (typeof SERIES)[number]['key'];

interface Series {
  key: SeriesKey;
  label: string;
  distribution: MetricDistribution | null;
  missing: number;
}

interface Repository {
  name: string;
  series: Series[];
}

interface Chart {
  metric: Metric;
  repositories: Repository[];
  min: number;
  max: number;
}

@Component({
  imports: [DecimalPipe],
  selector: 'app-general-summary-view',
  templateUrl: './general-summary-view.html',
  styleUrl: './general-summary-view.scss',
})
export class GeneralSummaryView {
  readonly results = input<Result[]>([]);
  readonly caseStudies = input<string[]>([]);
  readonly metrics = input<Metric[]>([]);
  readonly series = SERIES;

  readonly groups = computed(() => {
    const results = this.results();
    const variants = new Set(results.filter(result => result.comparisonGroup === 'llm')
      .map(result => parseThesisStrategy(result.strategy)?.variant));
    return VARIANTS.filter(variant => variants.has(variant.key)).map(variant => ({
      ...variant,
      charts: this.metrics().map(metric => this.chart(results, variant.key, metric)),
    }));
  });

  private chart(results: Result[], variant: string, metric: Metric): Chart {
    const repositories = this.caseStudies().map(name => {
      const groups: Record<SeriesKey, Result[]> = { baseline: [], variant: [], ground: [], sota: [] };
      for (const result of results) {
        if (result.caseStudy !== name) continue;
        if (result.comparisonGroup === 'literature') {
          groups[result.tool === 'GROUND_TRUTH' ? 'ground' : 'sota'].push(result);
        } else {
          const parsed = parseThesisStrategy(result.strategy);
          if (parsed?.variant === '') groups.baseline.push(result);
          else if (parsed?.variant === variant) groups.variant.push(result);
        }
      }
      return {
        name,
        series: SERIES.map(({ key, label }): Series => {
          const distribution = metricDistribution(groups[key], metric);
          return { key, label, distribution, missing: groups[key].length - (distribution?.count ?? 0) };
        }),
      };
    });
    const values = repositories.flatMap(repository => repository.series)
      .map(series => series.distribution)
      .filter((distribution): distribution is MetricDistribution => distribution !== null);
    return {
      metric,
      repositories,
      min: Math.min(0, ...values.map(value => value.min)),
      max: Math.max(100, ...values.map(value => value.max)),
    };
  }

  position(chart: Chart, value: number): number {
    return (value - chart.min) / (chart.max - chart.min) * 100;
  }
}
