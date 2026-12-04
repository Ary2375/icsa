# Behavioral Models for LLM-Driven Microservice Decomposition

An Angular dashboard for examining whether runtime-derived behavioral models provide useful context for LLM-driven microservice decomposition.

**GitHub Pages:** [https://ary2375.github.io/icsa/](https://ary2375.github.io/icsa/)

## Research workflow

1. Instrument each Java repository with the OpenTelemetry Java Agent and a custom extension that captures method parameters.
2. Run each repository's existing test suite automatically and collect `traces.json`, `metrics.json`, and `logs.json` through the OpenTelemetry Collector.
3. Process `traces.json` with GK-Tail+ to generate an EFSM, then independently with PM4Py to generate DFG, Inductive Miner, and Split Miner models.
4. Add one generated model at a time as the final artifact in the baseline LLM input. Repeat for every repository and model variant.
5. Compare the resulting decompositions in the Results dashboard.

The research starting point is [LLMs for Architectural Refactoring: An Exploratory Study on Monoliths to Microservices](https://doi.org/10.1109/icsa66085.2026.00033), presented at ICSA 2026.

## Application sections

- **Results**: filter and inspect all LLM experiments and literature/state-of-the-art reference results together as a table, bar charts, or radar charts. The table's **Compare with** selector defaults to the plain baseline for the same case study, tool, family, and chunk size. Alternatively, select a single literature reference to compare all displayed rows against its results for the same case study. Comparison data remains available even when hidden by filters; missing references produce an explicit notice instead of deltas. Higher/lower differences indicate numerical direction, not necessarily improvement.
- **General summary** (`/general-summary`): compare median, minimum and maximum values across repositories for each behavioral-model configuration and metric, alongside baseline, Ground Truth and state-of-the-art references. Bar-chart group titles and Only heatmap rows show only model names; legends identify the displayed series. Compact bar charts adapt repository groups to the available width without horizontal scrolling; repository labels wrap as needed.
- **Comparator** (`/comparator`): choose a reference experiment, then explore a selected experiment relative to that fixed reference. Either side can be an LLM experiment or a state-of-the-art method (DATACENTRIC, HyDec, LOG2MS, MONO2MICRO, Ground Truth). The two decompositions are shown side by side, with every microservice tagged as new, removed, merged, split, renamed, etc., the differing classes highlighted, and the coverage of the monolith reported for each. This page focuses exclusively on architectural structure; metrics remain in Results.
- **Methodology**: review telemetry collection, model generation, and the repeated LLM experiment.
- **Artifacts**: preview or download telemetry JSON and model specifications, and view rendered diagrams grouped by repository.

## Repository structure

```text
.github/workflows/deploy.yml       GitHub Pages release workflow
src/app/pages/dashboard/           Results dashboard
src/app/pages/general-summary/     Cross-repository metric summary
src/app/pages/comparator/          Side-by-side comparison of two decompositions
src/app/pages/methodology/         Pipeline, diagrams, and references
src/app/pages/artifacts/           Artifact browser
src/assets/data/results.json       Dataset consumed by Results
src/assets/data/monoliths/         Reference class lists, raw LLM decompositions and state-of-the-art decompositions read live by the Comparator
src/assets/artifacts/<repository>/ Telemetry and model files by repository
src/assets/theme/colors.scss       Shared color tokens
src/assets/theme/global.scss       Shared page layout and typography
```

The artifact catalog is maintained in `src/app/pages/artifacts/artifacts.ts`. When adding or removing files, update the corresponding repository/model entry there. Repository directory names must match the `Case Study` values in `results.json` (currently `7ep-demo`, `JPetStore`, `PartsUnlimitedMRP`, and `Spring-PetClinic`).

## Updating results and artifacts

The table shows coverage (observed entities %) and partition count next to quality metrics. Expand **Details** in a row for observed-entity count and partition sizes Min/Med/Max. These fields are not included in quality-metric deltas. `Partition Size Med` retains its source name because its mean/median definition has not been confirmed. Missing structural data is displayed as N/A, not zero.

The **Coverage** view shows one scatter chart per metric selected in the sidebar, with all metrics selected initially. The same sidebar configuration filters and repository selection apply. Colors use the same shared legend as other charts; a separate shape legend identifies experiments (circles), plain baselines (squares), and literature references (diamonds). Axis margins keep points at 0 and 100 inside the plot. Tooltips identify the configuration and observed-entity count. Missing coverage/metric values are excluded with a notice; overlapping points can represent multiple configurations.

The **Heatmap** view shows one diagram per selected chunk, with AI and CONCAT aggregation stacked vertically. For the selected repository and LLM, its rows show GFSM, DFG, Inductive Miner, Split Miner and All, and its columns show the selected quality metrics. The **Compare with** selector defaults to the standard plain baseline for the same repository, LLM, chunk and aggregation; alternatively select Ground Truth or an individual state-of-the-art method for the same repository. Each cell is the result minus that reference. References remain available even if hidden by filters; an unavailable reference produces a notice and N/A cells. A continuous orange-to-blue legend shows a common scale (negative differences are orange, positive differences blue; colors are capped beyond −100 and +100, not the displayed differences). Intensity follows a fourth-root scale to make smaller differences more visible; numerical direction does not imply improvement. Missing results, references or metrics appear as N/A. The heatmap uses only standard results; the full integration toggle remains available in the other views.

The **General summary** page also offers a **Heatmap** mode, with one table per repository and one row per selected behavioral variant. Each cell is the variant median minus the reference median, not the median of individual experiment differences. Variant and baseline medians use the same independently filtered samples as **Distributions**, pooling selected LLMs, chunks and AI/CONCAT aggregations with equal weight per result. Missing metric values are excluded independently from each median; a cell is N/A if either median is unavailable, including when all baselines are filtered out. Individual literature references remain available independently of filters. Hover over a cell for both medians and their sample counts. Only standard results are included; the Dashboard heatmap retains its experiment-level matching-baseline comparisons.

The **Metric summary** view shows a min–max interval and median for each selected metric and LLM input variant, including the plain baseline and behavioral-only variants. It summarizes absolute values, not differences from baseline, for the selected repository and LLM across the available chunk/AI/CONCAT combinations permitted by the filters. Each result has equal weight; for an even number of results the median is the mean of the two middle values. Counts and excluded missing metric values are shown; N/A indicates no available values. Selected state-of-the-art methods and Ground Truth are shown as individual diamond-marked reference values, not aggregated with the LLM results; MONO2MICRO strategies remain separate. References remain visible when all LLMs are filtered out. Full integration results, when enabled, have separate intervals and may cover fewer combinations than the standard run; reference values are not duplicated. The axis includes 0–100 and expands for values outside this range, including reference values.

The **General summary** page groups charts by behavioral variant (GFSM, DFG, Inductive Miner, Split Miner, All), with one chart per selected metric and all repositories side by side. Each repository has four bars, ordered left to right: baseline LLM results (red), that behavioral variant (orange), state-of-the-art references excluding Ground Truth (blue), and Ground Truth (green). Bar height is the median and whiskers show the minimum and maximum. Baseline and variant values pool the selected LLMs, chunks and AI/CONCAT runs, with equal weight per result; the state-of-the-art median gives equal weight to selected reference configurations, including each MONO2MICRO strategy separately. The page has its own sidebar filters, which apply independently to all four series; an excluded baseline or reference is not silently reinstated. Standard results only are used. Missing series are marked ×/N/A; bar tooltips list sample counts and excluded missing metric values. The shared per-chart axis includes 0–100 and expands as necessary. All General summary views omit explanatory prose and detail tables, retaining titles, legends, tooltips and missing-data notices; calculation definitions are documented here.

Observed-entity coverage is read from `# Obs. Ents. (%)`; it is not asserted to measure output completeness and is distinct from `c2c_cvg` metrics. No missing-entity counts, aggregate scores, or statistical significance are inferred.

The **Radar summary** mode in **General summary** shows one radar across all repositories, with selected metrics as axes and six series: Baseline, GFSM, DFG, Inductive Miner, Split Miner and All. For each series and metric, it first computes the median across selected LLMs, chunks and AI/CONCAT experiments within each repository, then the median of those repository medians. Thus each available repository has equal weight, unlike pooling all experiments. Values are absolute and are not normalized or interpreted as quality scores; larger radar areas do not imply better results. All axes share a scale including 0–100 and expanding for out-of-range aggregates. Only standard baseline and static-plus-behavioral configurations are included; literature references and behavioral-only variants are excluded. Sidebar filters apply independently to every series. Missing metrics and repositories are excluded independently; missing aggregate values leave gaps rather than zeros. Tooltips show aggregate values and repository/experiment counts. At least three selected metrics are required for the radar. The legend can hide individual series.

The **Only** mode in **General summary** combines an aggregated metric heatmap with bar charts separated by repository. For the metric heatmap, each metric and series first computes each repository's median over selected LLMs, chunks and AI/CONCAT experiments, then the median of repository medians, giving each available repository equal weight. It maps `only_gfsm` to `gfsm`, `only_dfg` to `dfg`, `only_inductive_miner` to `inductive_miner`, `only_split_miner` to `split_miner`, and `only_behavior` to `all`. Within each repository the static-plus-model sample includes only LLMs with selected only configurations; plain static baselines are excluded. The metric heatmap has one row per selected only variant and shows **aggregated only median minus aggregated static-plus-model median**, not a median of differences. Numerical color direction does not imply improvement; colors alone are capped at -100/+100. Below it, bar charts show repositories side by side, with three bars per repository comparing Only, SOTA and Ground Truth. Each bar uses the median and min-max of selected experiments or reference configurations within that repository; LLMs, chunks and AI/CONCAT runs are pooled locally, not across repositories. Chart scales include all individual experiment extremes. SOTA pools selected non-Ground-Truth reference configurations within each repository, counting MONO2MICRO strategies separately. Missing repository medians are excluded independently in the metric heatmap, so contributing repository sets may differ. Tooltip n/missing counts refer to repositories in the metric heatmap and experiments or reference configurations in bar charts. Only standard results are included. All sidebar filters apply independently; unavailable values remain N/A.

Only also shows **entity coverage**, using `observedEntitiesPercent` parsed from `# Obs. Ents. (%)`, not the `c2c_cvg` metrics. One scatter plot replaces the coverage heatmap and meters: X is median coverage, Y is the median of a metric chosen from the sidebar's selected metrics. Both axes span 0-120 to leave space around points at 100%; the metric axis expands for values outside this range. Each point represents one Only model and repository, pooling selected LLMs, chunks and AI/CONCAT runs within that repository. Colors identify models; symbols identify repositories. Both medians exclude missing values independently, so their sample counts can differ; tooltips show repository, model, median, min, max, valid and missing counts for each coordinate. Points require both medians; unavailable combinations are reported as N/A rather than plotted at zero. Static and literature configurations are excluded. The plot follows configuration and repository filters, requires at least one selected metric, and leaves the existing metric heatmap and bar charts unchanged.

Edit `src/assets/data/results.json`. The dashboard reads `llm_comparison` for LLM strategy results and `variant_comparison` for literature/state-of-the-art results. The latter includes DATACENTRIC, GROUND_TRUTH, HyDec, LOG2MS, and MONO2MICRO; the `business` and `natural` strategies are shown as separate MONO2MICRO configurations. LLM rows repeated in `variant_comparison` are ignored by the dashboard.

To update the data, paste the export of the analysis into `results.json` as it is: no manual cleanup is needed. When the site loads it, `src/app/services/results/results-schema.ts` filters it automatically. At the top of that file, `INCLUDED_LLMS` and `INCLUDED_LITERATURE` list the models and state-of-the-art methods shown, and only LLM strategies shaped like `<chunk>_<ai|concat>[_<input>]` (e.g. `30k_ai_dfg`) are kept. Anything else, such as Gemini, GPT-5, the `Hierarchical` runs, or `raw_data`, is ignored. To show a new model or tool, add its exact `Tool` name to the matching list (an LLM also needs its folder in `decomposition-source.ts` for the Comparator). To show a new column, add one line to `FIELDS` in the same file and declare the field in `result.model.ts`. An invalid value is reported with its row and column.

The dashboard combines both sources in the same views. Literature tools are reference points; LLM strategy keys identify baseline and augmented inputs:

- `80k_ai`: baseline input
- `80k_ai_dfg`: baseline plus a DFG
- `80k_ai_gfsm`: baseline plus an EFSM/GFSM
- `80k_ai_inductive_miner`: baseline plus an Inductive Miner model
- `80k_ai_split_miner`: baseline plus a Split Miner model

Bar charts group results by model and strategy, with one category label and adjacent bars for the available chunk sizes. Literature references each get their own category. This keeps the two LLMs directly comparable without repeating a category for every chunk, while retaining every result. Colors identify variants and chunk sizes; grey bands highlight baselines and literature references. Tooltips show the full model and strategy.

Bar charts use vertical bars and a shared model selector: only one LLM is displayed at a time across all metrics, with all its filtered strategies and chunk sizes. Selected literature references stay visible alongside either model. If filters exclude the active model, the selector falls back to the first available model. Full tool and strategy names remain available in tooltips.

Each result entry needs `Case Study`, `Tool`, `Strategy`, and the metric fields displayed by the table. Keep case-study and tool names consistent across strategies so baseline comparisons can be matched. Store repository files under `src/assets/artifacts/<Case Study>/` and update the artifact catalog when paths or files change.

Run the production build locally before publishing:

```bash
npm ci
npm run build
```

## Comparator

The Comparator page contains only the two-experiment structural comparison.
Choose a monolith, then configure a **Reference experiment** and a **Selected
experiment**. All changes are directional: reference to selected. Changing the
selected experiment preserves the reference, so it can serve as a stable
baseline across multiple comparisons. Changing monolith resets both selections.
Identical selections are allowed and explicitly reported.

- **Selection by factor:** each experiment is chosen first by **approach**: one
  of the LLMs or one of the state-of-the-art methods (menu grouped as “LLM” and
  “State of the art”). For an LLM the remaining factors are **chunk size**
  (30k / 50k / 80k), **artifact preparation** (AI / CONCAT) and **behavioral
  input** (static only, static + one model, static + all models, or behavioral
  models only, grouped in the menu). Values that no experiment combines with the
  current choices are disabled, so a selection never ends in a dead end. For a
  state-of-the-art method those factors do not apply and are hidden; a
  **configuration** menu appears only when the method has several (MONO2MICRO
  `business` / `natural`). Switching approach keeps the other choices when
  possible, otherwise it moves to the closest experiment of the new approach. The
  chosen experiment is spelled out below the controls, for example
  “Deepseek 32 Terminus · 30k · AI · Static + DFG” or “MONO2MICRO (business)”.
- **Scope:** the 528 thesis LLM experiments (4 monoliths × 2 LLMs × 3 chunk
  sizes × 2 preparations × 11 inputs) can be compared with the state-of-the-art
  decompositions listed in `variant_comparison` of `results.json`: DATACENTRIC,
  GROUND_TRUTH, HyDec, LOG2MS (JPetStore and Spring-PetClinic only) and MONO2MICRO
  (`business` and `natural`). Other outputs of the original study (other LLMs,
  hierarchical or zero-shot runs, MEM, MOSAIC) are not part of the comparison. An
  LLM experiment whose strategy name does not follow the
  chunk/preparation/input pattern stops the page with an explicit error instead
  of being silently skipped.
- **Default:** the reference starts as the static baseline and the selected
  experiment as the same setting plus a DFG. Both can be changed independently;
  a state-of-the-art method is never a default.

- **Side-by-side comparison:** the reference decomposition on the left and the
  selected experiment on the right, with service and class counts and the raw
  JSON link. Every service carries a tag (new, removed,
  merged, split, reorganized, modified, renamed, unchanged or uncertain) and the
  services it relates to on the other side. Unchanged services are collapsed.
  The classes of each service are listed in alphabetical order (ignoring case)
  to make a class easy to find.
- **Summary:** counts of new services, removed services, merge operations and
  split operations, plus the change in monolith coverage.
- **Legend:** a single legend below the columns explains every service tag (New,
  Removed, Merged, Split / Split part, Reorganized, Modified, Renamed,
  Unchanged, Uncertain) and every class tag (→ / ← service, not in selected, not
  in reference, repeated assignment). The columns themselves contain no warning
  boxes.
- **Evolution semantics:** services are linked through the classes they share.
  One reference service with several successors is a split; several reference
  services with one successor form a merge; many-to-many groups are mixed
  reorganizations and are not counted as merges or splits. A one-to-one group is
  unchanged, renamed (equal class sets) or modified (different class sets). A
  nonempty service is *new* only when none of its class IDs exists in the
  reference, and *removed* only when none survives in the selected experiment.
  These terms describe decompositions, not code that was added or deleted. Only
  IDs assigned exactly once on each side create a link, and no name-similarity or
  majority heuristic is used; groups touching repeated IDs, and empty services,
  are *uncertain*.
- **Monolith coverage:** for each decomposition, the share of the monolith's own
  class list that it assigns to a service. The class list is the set of distinct
  classes in the monolith's `reference_decomposition.json`. IDs match either by
  fully-qualified name or by an unambiguous simple name. The panel also lists
  the classes that are not covered, the number of IDs outside the class list
  (for example tests or other artifacts), and the number of simple names that
  match several classes; neither of the last two is counted as covered. When the
  evaluator's observed-entity figure exists it is shown separately, because it is
  a different measure. Coverage is not a quality measure, and a missing class
  list is shown as unavailable rather than as zero.

Class IDs are compared exactly as recorded. The comparison does not infer
cohesion, coupling, architectural quality or causality from class co-location.

### Data source: always read live

There is no generated index and no script to run. Every time the page is opened:

1. `results.json` provides the list of experiments: the LLM strategies and the
   state-of-the-art rows of `variant_comparison`.
2. When an experiment is chosen, only its decomposition file and the
   monolith's `reference_decomposition.json` are fetched, with
   `Cache-Control: no-cache` so edited files are never served stale.

The Comparator therefore always reflects the files currently deployed. A missing
or malformed file, an unsupported strategy name, an unmapped monolith/LLM/method
or a duplicate experiment shows an explicit error instead of being skipped.

`src/assets/data/monoliths` contains what the Comparator needs: for each
monolith, `reference_decomposition.json` (its class list), the raw
`decomposition.json` of every compared LLM experiment under
`summaries/<llm>/<chunk>/artifacts_<ai|concat>/<variant>/` (an empty variant
folder is the static baseline), and the `class_decomposition.json` of every
state-of-the-art method under `summaries/<method>/n_partitions/` (MONO2MICRO:
`summaries/mono2micro/<N>_partitions/<business|natural>/`). The
`class_decomposition.json` is the one whose number of services matches
`#Partitions` in `results.json`; the `filtered_*`, visualization, method-level,
`original.json`, MEM and MOSAIC files are kept in the repository but not read.
These files must be committed for deployment.

`angular.json` publishes only the files above with the site (528 LLM
decompositions, 22 method decompositions and the 4 references); the rest of the
tree is excluded.

To add a monolith, LLM or method, add its data folder to `MONOLITH_FOLDERS` /
`LLM_FOLDERS` / `LITERATURE_FOLDERS` in `src/app/utils/decomposition-source.ts`
(and a new chunk size, LLM or method to the globs in `angular.json`). For a new
MONO2MICRO run, also add its partition count to `MONO2MICRO_PARTITIONS`. Quality
metrics, tokens and automatic research notes are not part of this page.

Focused validation:

```bash
npm test -- --watch=false --include="src/app/utils/decomposition-analysis.spec.ts" --include="src/app/utils/decomposition-source.spec.ts" --include="src/app/utils/experiment-selection.spec.ts" --include="src/app/services/decompositions/decompositions.spec.ts" --include="src/app/components/experiment-picker/experiment-picker.spec.ts" --include="src/app/pages/comparator/comparator.spec.ts"
```

## Local development

```bash
npm ci
npm start
```

The development server runs at `http://localhost:4200/` and reloads when source files change. Run unit tests with:

```bash
npm test
```

## Deploying a release

The workflow in `.github/workflows/deploy.yml` deploys when a GitHub Release is **published**. A push to `main` alone does not trigger deployment.

1. Commit and push the updated dataset, artifact files/catalog, and application changes.
2. Create a GitHub Release from the commit or tag containing those changes.
3. Publish the release. GitHub Actions builds the production app and deploys it to Pages.

The workflow can also be started manually with `workflow_dispatch`. In repository settings, configure GitHub Pages to use **GitHub Actions** as its deployment source. Check the Actions tab for build and deployment status.
