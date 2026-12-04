import { DecimalPipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { Metric, Result } from '../../models/result.model';
import { parseThesisStrategy } from '../../utils/experiment-selection';
import { median, metricDistribution, MetricDistribution } from '../../utils/metric-distribution';
import { deltaColor } from '../../utils/chart-colors';
import { OnlyCoverageView } from '../only-coverage-view/only-coverage-view';

const VARIANTS = [
  { key: 'gfsm', label: 'GFSM', only: 'only_gfsm' },
  { key: 'dfg', label: 'DFG', only: 'only_dfg' },
  { key: 'inductive_miner', label: 'Inductive Miner', only: 'only_inductive_miner' },
  { key: 'split_miner', label: 'Split Miner', only: 'only_split_miner' },
  { key: 'all', label: 'All behavioral models', only: 'only_behavior' },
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
  matching: MetricDistribution | null;
  matchingMissing: number;
}

interface Chart {
  metric: Metric;
  repositories: Repository[];
  min: number;
  max: number;
  sourceRepositories: Repository[];
}

@Component({
  imports: [DecimalPipe, OnlyCoverageView],
  selector: 'app-general-summary-view',
  templateUrl: './general-summary-view.html',
  styleUrl: './general-summary-view.scss',
})
export class GeneralSummaryView {
  readonly results = input<Result[]>([]);
  readonly caseStudies = input<string[]>([]);
  readonly metrics = input<Metric[]>([]);
  readonly only = input(false);
  readonly series = computed(() => SERIES.filter(series => !this.only() || series.key !== 'baseline').map(series => ({
    ...series,
    label: this.only()
      ? series.key === 'baseline' ? 'Static + matching behavioral model'
        : series.key === 'variant' ? 'Behavioral model only' : series.label
      : series.label,
  })));
  readonly color = deltaColor;
  readonly scaleGradient = `linear-gradient(to right, ${Array.from({ length: 201 }, (_, index) =>
    `${deltaColor(index - 100)} ${index / 2}%`).join(', ')})`;

  readonly groups = computed(() => {
    const results = this.results();
    if (this.only()) {
      return VARIANTS.flatMap(variant => {
        const hasOnly = results.some(result => result.comparisonGroup === 'llm' &&
          parseThesisStrategy(result.strategy)?.variant === variant.only);
        if (!hasOnly) return [];
        return [{
          key: variant.only,
          label: variant.label,
          charts: this.metrics().map(metric => this.chart(results, variant.key, metric, variant.only)),
        }];
      });
    }
    const variants = new Set(results.filter(result => result.comparisonGroup === 'llm')
      .map(result => parseThesisStrategy(result.strategy)?.variant));
    return VARIANTS.filter(variant => variants.has(variant.key)).map(variant => ({
      ...variant,
      charts: this.metrics().map(metric => this.chart(results, variant.key, metric)),
    }));
  });

  readonly onlyHeatmaps = computed(() => {
    if (!this.only()) return [];
    return [{
      name: 'All repositories',
      rows: this.groups().map(group => ({
        key: group.key,
        label: group.label,
        cells: group.charts.map(chart => {
          const repository = chart.repositories[0];
          const only = repository.series.find(series => series.key === 'variant')!;
          const matching = repository.matching;
          return {
            metric: chart.metric,
            delta: only.distribution && matching ? only.distribution.median - matching.median : null,
            only: only.distribution,
            matching,
            onlyMissing: only.missing,
            matchingMissing: repository.matchingMissing,
          };
        }),
      })),
    }];
  });

  private chart(results: Result[], variant: string, metric: Metric, onlyVariant?: string): Chart {
    const sourceRepositories = this.caseStudies().map(name => {
      const onlyTools = new Set(results.filter(result => result.caseStudy === name &&
        result.comparisonGroup === 'llm' && parseThesisStrategy(result.strategy)?.variant === onlyVariant)
        .map(result => result.tool));
      const groups: Record<SeriesKey, Result[]> = { baseline: [], variant: [], ground: [], sota: [] };
      for (const result of results) {
        if (result.caseStudy !== name) continue;
        if (result.comparisonGroup === 'literature') {
          groups[result.tool === 'GROUND_TRUTH' ? 'ground' : 'sota'].push(result);
        } else {
          const parsed = parseThesisStrategy(result.strategy);
          if (onlyVariant) {
            if (parsed?.variant === variant && onlyTools.has(result.tool)) groups.baseline.push(result);
            else if (parsed?.variant === onlyVariant) groups.variant.push(result);
          } else {
            if (parsed?.variant === '') groups.baseline.push(result);
            else if (parsed?.variant === variant) groups.variant.push(result);
          }
        }
      }
      const matching = metricDistribution(groups.baseline, metric);
      return {
        name,
        matching,
        matchingMissing: groups.baseline.length - (matching?.count ?? 0),
        series: this.series().map(({ key, label }): Series => {
          const distribution = metricDistribution(groups[key], metric);
          return { key, label, distribution, missing: groups[key].length - (distribution?.count ?? 0) };
        }),
      };
    });
    const repositories = onlyVariant ? [{
      name: 'All repositories',
      matching: this.repositoryDistribution(sourceRepositories.map(repository => repository.matching)),
      matchingMissing: sourceRepositories.filter(repository => !repository.matching).length,
      series: this.series().map(({ key, label }) => {
        const distributions = sourceRepositories.map(repository =>
          repository.series.find(series => series.key === key)!.distribution);
        const distribution = this.repositoryDistribution(distributions);
        return { key, label, distribution, missing: distributions.filter(value => value === null).length };
      }),
    }] : sourceRepositories;
    const values = sourceRepositories.flatMap(repository => repository.series)
      .map(series => series.distribution)
      .filter((distribution): distribution is MetricDistribution => distribution !== null);
    return {
      metric,
      repositories,
      sourceRepositories,
      min: Math.min(0, ...values.map(value => value.min)),
      max: Math.max(100, ...values.map(value => value.max)),
    };
  }

  private repositoryDistribution(distributions: (MetricDistribution | null)[]): MetricDistribution | null {
    const values = distributions.filter((value): value is MetricDistribution => value !== null)
      .map(value => value.median);
    if (!values.length) return null;
    return { min: Math.min(...values), median: median(values)!, max: Math.max(...values), count: values.length };
  }

  position(chart: Chart, value: number): number {
    return (value - chart.min) / (chart.max - chart.min) * 100;
  }
}
