import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { Dashboard } from './dashboard';
import { ResultsService } from '../../services/results/results';
import { Result } from '../../models/result.model';

describe('Dashboard', () => {
  let component: Dashboard;
  let fixture: ComponentFixture<Dashboard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [{ provide: ResultsService, useValue: { getResults: () => of([]) } }],
    }).compileComponents();

    fixture = TestBed.createComponent(Dashboard);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows one model with all its strategies and the same references', () => {
    const makeResult = (tool: string, strategy: string, comparisonGroup: 'llm' | 'literature') =>
      Object.assign(new Result(), { caseStudy: 'demo', tool, strategy, comparisonGroup });
    const deepseek = [
      makeResult('LLM: Deepseek', '30k_ai', 'llm'),
      makeResult('LLM: Deepseek', '50k_ai', 'llm'),
      makeResult('LLM: Deepseek', '30k_concat', 'llm'),
    ];
    const glm = makeResult('LLM: GLM', '30k_ai', 'llm');
    const reference = makeResult('DATACENTRIC', 'default', 'literature');
    const results = [...deepseek, glm, reference];
    component.results.set(results);
    component.selectedConfigs.set(results.map(result => result.configKey));

    expect(component.barResults()).toEqual([...deepseek, reference]);
    component.selectedBarModel.set('LLM: GLM');
    expect(component.barResults()).toEqual([glm, reference]);
    component.selectedConfigs.set([...deepseek, reference].map(result => result.configKey));
    expect(component.activeBarModel()).toBe('LLM: Deepseek');
    expect(component.barResults()).toEqual([...deepseek, reference]);
    component.selectedConfigs.set([reference.configKey]);
    expect(component.barModels()).toEqual([]);
    expect(component.barResults()).toEqual([reference]);
    component.selectedConfigs.set([]);
    expect(component.barResults()).toEqual([]);
  });

  it('shows summaries for selected metrics and the selected repository and model', () => {
    const make = (caseStudy: string, tool: string, strategy: string) =>
      Object.assign(new Result(), { caseStudy, tool, strategy, comparisonGroup: 'llm', CiD: 10, CMod: 20 });
    const data = [
      make('demo', 'LLM: A', '30k_ai_dfg'),
      make('demo', 'LLM: A', '50k_concat_dfg'),
      make('demo', 'LLM: B', '30k_ai_dfg'),
      make('other', 'LLM: A', '80k_ai_dfg'),
    ];
    component.results.set(data);
    component.selectedConfigs.set(data.map(result => result.configKey));
    component.selectedMetrics.set(['CiD', 'CMod']);
    component.viewMode.set('summary');
    fixture.detectChanges();
    const charts = fixture.nativeElement.querySelectorAll('app-metric-summary-view');
    expect(charts).toHaveLength(2);
    expect(charts[0].textContent).toContain('10 / 10 / 10');
    expect(charts[0].textContent).toContain('· 2');
    component.selectedBarModel.set('LLM: B');
    fixture.detectChanges();
    expect(charts[0].textContent).toContain('· 1');
  });

  it('shows filtered reference results even without an LLM and updates for each repository', () => {
    const make = (caseStudy: string, tool: string, value: number) =>
      Object.assign(new Result(), { caseStudy, tool, strategy: 'default', comparisonGroup: 'literature', CiD: value });
    const groundTruth = make('demo', 'GROUND_TRUTH', 90);
    const data = [groundTruth, make('demo', 'DATACENTRIC', 50), make('other', 'GROUND_TRUTH', 80)];
    component.results.set(data);
    component.selectedConfigs.set(data.map(result => result.configKey));
    component.selectedMetrics.set(['CiD']);
    component.viewMode.set('summary');
    fixture.detectChanges();

    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelectorAll('.reference-row')).toHaveLength(2);
    expect(host.textContent).toContain('Ground Truth');
    component.selectedConfigs.set([groundTruth.configKey]);
    fixture.detectChanges();
    expect(host.querySelectorAll('.reference-row')).toHaveLength(1);
    component.selectedRepository.set('other');
    fixture.detectChanges();
    expect(host.querySelector('.reference-row')?.textContent).toContain('80');
  });

  it('hides full integration only in heatmap without changing the setting in other views', () => {
    const make = (strategy: string, value: number) =>
      Object.assign(new Result(), { caseStudy: 'demo', tool: 'LLM: Test', strategy, comparisonGroup: 'llm', CiD: value });
    const baseline = make('30k_ai', 10);
    const variant = make('30k_ai_dfg', 15);
    const full = make('30k_ai_dfg', 50);
    component.results.set([baseline, variant]);
    component.fullIntegrationResults.set([full]);
    component.selectedConfigs.set([baseline.configKey, variant.configKey]);
    component.selectedMetrics.set(['CiD']);
    component.includeFull.set(true);
    component.viewMode.set('heatmap');
    fixture.detectChanges();

    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelector('.full-toggle')).toBeNull();
    expect(host.querySelectorAll('app-heatmap-view table')).toHaveLength(1);
    expect(host.querySelector('app-heatmap-view tbody')?.textContent).toContain('+5.0');
    expect(host.querySelector('app-heatmap-view')?.textContent).not.toContain('Full integration test');

    component.viewMode.set('summary');
    fixture.detectChanges();
    expect((host.querySelector('.full-toggle input') as HTMLInputElement).checked).toBe(true);
    expect(host.querySelector('app-metric-summary-view')?.textContent).toContain('Full integration test');
  });

});
