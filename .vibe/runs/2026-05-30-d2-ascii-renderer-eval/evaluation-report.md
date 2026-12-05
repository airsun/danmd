# D2 ASCII Renderer Startup Impact Evaluation

## Question

Evaluate the impact of replacing the current default ASCII/code-block rendering path with D2 rendering for ASCII architecture diagrams, using `architecture.md` from:

`/Users/gunegg/Works/vibe-tech/ldap-user-sync/openspec/architecture.md`

## Setup

Current baseline:

- Started a temporary `danmd` server pointed at `architecture.md`.
- Loaded the page in headless Chrome 5 times.
- Measured DOMContentLoaded, Markdown visible, Code Figure visible, and network idle.

D2 cost:

- Installed `@terrastruct/d2` into `/tmp/danmd-d2-eval` for evaluation only.
- Used `examples/ldap-user-sync-architecture.d2` as the D2 equivalent of the ASCII system architecture diagram.
- Measured cold Node process import + compile + render for `dagre` and `elk` layouts, 3 runs each.
- Tried a browser-side D2 import/render smoke test using the package browser bundle.

Raw outputs:

- `/tmp/danmd-d2-startup-impact.json`
- `/tmp/danmd-architecture-baseline-load.json`

## Results

Current `architecture.md` page baseline, median:

| Metric | Median |
|---|---:|
| DOMContentLoaded | 94 ms |
| Markdown visible | 257 ms |
| Code Figure visible | 266 ms |
| Network idle | 677 ms |

D2 package size:

| Asset | Size |
|---|---:|
| Browser bundle | 8.19 MB |
| Browser bundle gzip | 1.11 MB |
| Node WASM | 22.07 MB |
| Installed package | about 57 MB |

D2 cold Node render for one diagram, median:

| Layout | Import | Compile | Render | Total |
|---|---:|---:|---:|---:|
| dagre | 2 ms | 555 ms | 58 ms | 615 ms |
| elk | 2 ms | 584 ms | 59 ms | 645 ms |

Browser-side smoke:

- Import/render did not complete within 30 seconds in the current headless Chrome run.
- Console reported `Invalid regular expression flags` from the browser bundle.
- This suggests the current `@terrastruct/d2` browser wrapper is not a safe direct browser dependency for this app without extra compatibility work.

## Assessment

Replacing default ASCII Code Figure rendering with D2 on the startup path is not acceptable.

Reasons:

- Current Code Figure visibility is around 266 ms. A single cold D2 render adds roughly 615-645 ms before considering browser bundle download, parsing, and worker/WASM setup.
- The browser bundle is too large for eager startup loading: about 8.19 MB decoded and 1.11 MB gzip.
- Browser-side D2 import/render is not currently reliable in the tested environment.
- D2 does not automatically understand arbitrary ASCII box drawings. A default ASCII renderer would still need heuristic detection and conversion, which adds correctness risk.

## Recommendation

Do not make D2 the default renderer for all ASCII diagrams.

Prefer this model:

1. Keep unlabeled fences and ASCII box drawings as fast Code Figures by default.
2. Add explicit `d2` fence support as an optional enhanced renderer.
3. Render D2 lazily only when a document contains ` ```d2 `.
4. Show a compact loading surface for each D2 figure, not a page-level loading block.
5. Cache rendered SVG by source hash during the session.
6. Keep fallback to Code Figure on render failure.

For the specific "ASCII architecture diagram" upgrade, use an explicit conversion workflow:

- Convert the ASCII system architecture diagram to D2 source.
- Store it as ` ```d2 ` in Markdown or as a neighboring `.d2` source.
- Let `danmd` render it through the optional D2 renderer.

## Decision

D2 is promising for higher-quality architecture diagrams, but should be introduced as an opt-in enhanced diagram renderer, not as a default ASCII renderer.

