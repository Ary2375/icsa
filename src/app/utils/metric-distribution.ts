import { Metric, Result } from '../models/result.model';

export interface MetricDistribution {
  min: number;
  median: number;
  max: number;
  count: number;
}

export function median(values: number[]): number | null {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function metricDistribution(results: Result[], metric: Metric | 'observedEntitiesPercent'): MetricDistribution | null {
  const values = results.map(result => result[metric])
    .filter((value): value is number => typeof value === 'number' && Number.isFinite(value))
    .sort((a, b) => a - b);
  if (!values.length) return null;
  return {
    min: values[0],
    median: median(values)!,
    max: values[values.length - 1],
    count: values.length,
  };
}
