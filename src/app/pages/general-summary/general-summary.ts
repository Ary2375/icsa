import { Component, computed, OnInit, signal } from '@angular/core';
import { Filters } from '../../components/filters/filters';
import { GeneralSummaryView } from '../../components/general-summary-view/general-summary-view';
import { HeatmapView } from '../../components/heatmap-view/heatmap-view';
import { SummaryRadarView } from '../../components/summary-radar-view/summary-radar-view';
import { Metric, METRICS, Result } from '../../models/result.model';
import { ResultsService } from '../../services/results/results';

@Component({
  imports: [Filters, GeneralSummaryView, HeatmapView, SummaryRadarView],
  selector: 'app-general-summary',
  templateUrl: './general-summary.html',
  styleUrl: './general-summary.scss',
})
export class GeneralSummary implements OnInit {
  readonly results = signal<Result[]>([]);
  readonly selectedConfigs = signal<string[]>([]);
  readonly selectedMetrics = signal<Metric[]>([...METRICS]);
  readonly viewMode = signal<'distribution' | 'heatmap' | 'radar' | 'only'>('distribution');
  readonly caseStudies = computed(() => [...new Set(this.results().map(result => result.caseStudy))]);
  readonly filteredResults = computed(() => {
    const configs = new Set(this.selectedConfigs());
    return this.results().filter(result => configs.has(result.configKey));
  });

  constructor(private readonly resultsService: ResultsService) {}

  ngOnInit(): void {
    this.resultsService.getResults().subscribe(data => {
      this.results.set(data);
      this.selectedConfigs.set([...new Set(data.map(result => result.configKey))]);
    });
  }
}
