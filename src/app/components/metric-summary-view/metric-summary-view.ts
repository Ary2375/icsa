import { DecimalPipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { Metric, Result } from '../../models/result.model';
import { compareVariants } from '../../utils/chart-colors';
import { parseThesisStrategy, variantLabel } from '../../utils/experiment-selection';
import { metricDistribution, MetricDistribution } from '../../utils/metric-distribution';

interface SummaryRow {
  variant: string;
  label: string;
  standard: MetricDistribution | null;
  full: MetricDistribution | null;
  standardMissing: number;
  fullMissing: number;
}

@Component({
  imports: [DecimalPipe],
  selector: 'app-metric-summary-view',
  templateUrl: './metric-summary-view.html',
  styleUrl: './metric-summary-view.scss',
})
export class MetricSummaryView {
  readonly results = input<Result[]>([]);
  readonly fullResults = input<Result[]>([]);
  readonly includeFull = input(false);
  readonly metric = input<Metric>('CMod');

  readonly rows = computed(() => {
    const groups = new Map<string, { standard: Result[]; full: Result[] }>();
    const add = (results: Result[], run: 'standard' | 'full') => {
      for (const result of results) {
        if (result.comparisonGroup !== 'llm') continue;
        const strategy = parseThesisStrategy(result.strategy);
        if (!strategy) continue;
        const group = groups.get(strategy.variant) ?? { standard: [], full: [] };
        group[run].push(result);
        groups.set(strategy.variant, group);
      }
    };
    add(this.results(), 'standard');
    if (this.includeFull()) add(this.fullResults(), 'full');
    return [...groups].sort(([a], [b]) => compareVariants(a, b)).map(([variant, group]): SummaryRow => {
      const standard = metricDistribution(group.standard, this.metric());
      const full = metricDistribution(group.full, this.metric());
      return {
        variant,
        label: variantLabel(variant),
        standard,
        full,
        standardMissing: group.standard.length - (standard?.count ?? 0),
        fullMissing: group.full.length - (full?.count ?? 0),
      };
    });
  });

  readonly references = computed(() => this.results()
    .filter(result => result.comparisonGroup === 'literature')
    .sort((a, b) => a.toolLabel.localeCompare(b.toolLabel) || a.strategy.localeCompare(b.strategy))
    .map(result => ({
      key: result.configKey,
      label: result.toolLabel,
      value: Number.isFinite(result[this.metric()]) ? result[this.metric()] : null,
    })));

  readonly domain = computed(() => {
    const distributions = this.rows().flatMap(row => [row.standard, row.full])
      .filter((value): value is MetricDistribution => value !== null);
    const references = this.references().map(reference => reference.value)
      .filter((value): value is number => value !== null);
    return {
      min: Math.min(0, ...distributions.map(value => value.min), ...references),
      max: Math.max(100, ...distributions.map(value => value.max), ...references),
    };
  });

  position(value: number): number {
    const { min, max } = this.domain();
    return (value - min) / (max - min) * 100;
  }

}
