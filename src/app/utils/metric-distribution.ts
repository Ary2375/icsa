import { Metric, Result } from '../models/result.model';

export interface MetricDistribution {
  min: number;
  median: number;
  max: number;
  count: number;
}

export function metricDistribution(results: Result[], metric: Metric): MetricDistribution | null {
  const values = results.map(result => result[metric])
    .filter(value => typeof value === 'number' && Number.isFinite(value))
    .sort((a, b) => a - b);
  if (!values.length) return null;
  const middle = Math.floor(values.length / 2);
  return {
    min: values[0],
    median: values.length % 2 ? values[middle] : (values[middle - 1] + values[middle]) / 2,
    max: values[values.length - 1],
    count: values.length,
  };
}
