import { DecimalPipe, UpperCasePipe } from '@angular/common';
import { Component, computed, input, signal } from '@angular/core';
import { Metric, Result } from '../../models/result.model';
import { compareChunks } from '../../utils/chart-colors';
import { parseThesisStrategy } from '../../utils/experiment-selection';

const VARIANTS = [
  { key: 'gfsm', label: 'GFSM' },
  { key: 'dfg', label: 'DFG' },
  { key: 'inductive_miner', label: 'Inductive Miner' },
  { key: 'split_miner', label: 'Split Miner' },
  { key: 'all', label: 'All' },
] as const;
const FAMILIES = ['ai', 'concat'] as const;

interface Cell {
  metric: Metric;
  delta: number | null;
}

interface Row {
  key: string;
  label: string;
  cells: Cell[];
}

interface Family {
  name: string;
  rows: Row[];
}

@Component({
  imports: [DecimalPipe, UpperCasePipe],
  selector: 'app-heatmap-view',
  templateUrl: './heatmap-view.html',
  styleUrl: './heatmap-view.scss',
})
export class HeatmapView {
  readonly results = input<Result[]>([]);
  readonly selectedConfigs = input<string[]>([]);
  readonly metrics = input<Metric[]>([]);
  readonly caseStudy = input('');
  readonly tool = input('');
  readonly comparisonKey = signal('baseline');
  readonly comparisonOptions = computed(() => {
    const options = new Map<string, string>();
    for (const result of this.results()) {
      if (result.comparisonGroup === 'literature') options.set(result.configKey, result.toolLabel);
    }
    return [...options].map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label));
  });
  readonly comparisonLabel = computed(() => this.comparisonKey() === 'baseline'
    ? 'matching baseline'
    : this.comparisonOptions().find(option => option.value === this.comparisonKey())?.label ?? this.comparisonKey());
  readonly selectedReference = computed(() => this.results().find(result =>
    result.comparisonGroup === 'literature' &&
    result.caseStudy === this.caseStudy() &&
    result.configKey === this.comparisonKey(),
  ));
  readonly scaleGradient = `linear-gradient(to right, ${Array.from({ length: 201 }, (_, index) =>
    `${this.color(index - 100)} ${index / 2}%`).join(', ')})`;

  readonly chunks = computed(() => {
    const selected = new Set(this.selectedConfigs());
    const standard = this.results().filter(result =>
      result.comparisonGroup === 'llm' && result.caseStudy === this.caseStudy() && result.tool === this.tool());
    const byStrategy = new Map(standard.map(result => [result.strategy, result]));
    const chunks = [...new Set(standard
      .filter(result => selected.has(result.configKey))
      .map(result => parseThesisStrategy(result.strategy))
      .filter(parsed => parsed && VARIANTS.some(variant => variant.key === parsed.variant))
      .map(parsed => parsed!.chunk))].sort(compareChunks);

    return chunks.map(chunk => {
      const families: Family[] = FAMILIES.map(name => {
        const reference = this.comparisonKey() === 'baseline'
          ? byStrategy.get(`${chunk}_${name}`)
          : this.selectedReference();
        const rows: Row[] = VARIANTS
          .filter(variant => selected.has(`${this.tool()}|${chunk}_${name}_${variant.key}`))
          .map(variant => {
            const result = byStrategy.get(`${chunk}_${name}_${variant.key}`);
            return {
              key: variant.key,
              label: variant.label,
              cells: this.metrics().map(metric => ({
                metric,
                delta: this.delta(result, reference, metric),
              })),
            };
          });
        return { name, rows };
      }).filter(family => family.rows.length > 0);
      return { chunk, families };
    });
  });

  private delta(result: Result | undefined, comparison: Result | undefined, metric: Metric): number | null {
    const value = result?.[metric];
    const reference = comparison?.[metric];
    if (typeof value !== 'number' || !Number.isFinite(value) ||
        typeof reference !== 'number' || !Number.isFinite(reference)) return null;
    const rounded = Math.round((value - reference) * 10) / 10;
    return rounded === 0 ? 0 : rounded;
  }

  color(delta: number | null): string {
    if (delta === null) return '#e8ebee';
    const strength = Math.pow(Math.min(Math.abs(delta) / 100, 1), 0.25);
    const lightness = 97 - strength * 40;
    return delta < 0
      ? `hsl(28, ${100 * strength}%, ${lightness}%)`
      : `hsl(211, ${100 * strength}%, ${lightness}%)`;
  }
}
