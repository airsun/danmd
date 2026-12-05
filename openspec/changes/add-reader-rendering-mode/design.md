## Context

`danmd` already has several reader-level behaviors that affect the whole document: theme preference, Mermaid rendering, table/code figures, Focus modes, and recently added terminal-style code reading. The current theme control lives inside the document switcher header as a compact menu, because earlier work treated theme as a low-frequency preference that should not compete with reading.

The new "Standard / Deluxe" rendering mode changes that framing. Rendering mode is not a document-navigation detail and not a single diagram action. It is a whole-reader profile: Standard prioritizes instant readable Markdown, while Deluxe enables a higher-cost enhancement pass for richer technical document presentation. Theme and rendering mode now belong to the same top-level "Reader preferences" category.

The D2 evaluation in `.vibe/runs/2026-05-30-d2-ascii-renderer-eval/evaluation-report.md` is an important constraint:

- Current `architecture.md` Code Figure visibility was about 266 ms.
- A single D2 cold render was about 615-645 ms in Node.
- The `@terrastruct/d2` browser bundle was about 8.19 MB decoded and 1.11 MB gzip.
- Browser-side D2 import/render was not reliable in the tested environment.

Therefore this change should establish the reader-mode shell and enhancement lifecycle first. D2 can be integrated only as a lazy, opt-in Deluxe renderer, and not as a startup-path replacement for ordinary ASCII code blocks.

## Goals / Non-Goals

**Goals:**

- Add a top-level Reader rendering preference: `standard` and `deluxe`.
- Make rendering mode visible in the main reader bar, adjacent to theme preference, without turning the bar into a heavy toolbar.
- Move theme preference into the same Reader preference area so whole-reader modes are discoverable at a glance.
- Keep Standard rendering fast and always available as the baseline.
- Run Deluxe as an asynchronous enhancement pass after standard Markdown is visible.
- Track enhancement lifecycle state per current document.
- Support per-block fallback when an enhancement fails, times out, or is cancelled.
- Persist the rendering preference similarly to theme preference.
- Leave space for D2 as the first Deluxe renderer while keeping D2 lazy and isolated from startup.

**Non-Goals:**

- Automatically converting arbitrary ASCII box drawings into D2.
- Making D2 the default renderer for unlabeled fences or all ASCII diagrams.
- Adding a full renderer plugin marketplace or extension system.
- Adding server-side D2 rendering in this change.
- Replacing Mermaid rendering, Table Focus, Code Focus, or existing code block behavior.
- Adding global "presentation mode" or visual redesign beyond the compact Reader preference controls and enhancement states.

## Decisions

### 1. Treat rendering mode as a Reader preference, not a block action

Rendering mode should sit beside theme as a whole-reader control. It affects how the current Markdown document is enhanced, not just a single diagram block. The control should be visible in the sticky reading bar so users understand which reading profile is active.

Alternative considered: expose D2 as a per-code-block `[render:d2]` button. That is useful later for local fallback, but it misses the product concept of "Deluxe mode" as an enhanced document-wide reading pipeline.

### 2. Keep Standard as the first paint path

The reader should always render the Markdown document in Standard mode first, even if the stored preference is Deluxe. After the document is readable, Deluxe starts an enhancement pass. This preserves the existing fast mental model: opening a document should never wait for high-cost renderers.

Alternative considered: block document display until Deluxe finishes when Deluxe is selected. The D2 evaluation shows this would add visible latency and introduce failure risk before the user can read anything.

### 3. Put Reader preferences in the main reading bar with low visual weight

The reading bar should gain a small preference cluster, for example `Standard ▾` and `Dark ▾`, aligned to the right with subdued styling. It should be one-glance visible, but still read as a low-frequency preference area.

This intentionally revises the older `refine-reading-bar-interaction` rule that theme controls are absent from the main bar. That rule made sense when theme was the only low-frequency preference. With Standard/Deluxe added, the model becomes "Reader preferences live in a compact top-level area; document switching stays separate."

Alternative considered: keep both controls inside the document switcher header. That buries Deluxe mode too deeply and couples document navigation to whole-reader rendering behavior.

### 4. Model enhancement as an asynchronous state machine

The frontend should keep a small enhancement state:

```text
renderingPreference: standard | deluxe
enhancementState: idle | planning | enhancing | partial | complete | failed
enhancementRun: number
```

When the document or rendering mode changes, increment `enhancementRun`. Async renderer results must check the current run before mutating the DOM. This mirrors the existing Mermaid render-run pattern and avoids stale Deluxe output landing after the user switches document or mode.

Alternative considered: keep no explicit lifecycle and fire renderers opportunistically. That would make cancellation, stale results, and status feedback harder to reason about.

### 5. Plan enhancements before loading expensive renderers

Deluxe mode should scan the already parsed/rendered document and produce an enhancement plan. The initial plan can recognize:

- explicit `d2` fences, when D2 renderer support exists
- future renderer targets such as richer tables or architecture blocks
- unsupported or ambiguous blocks that should remain Standard

Expensive renderers should be loaded only if the plan contains a compatible block. A document with no Deluxe targets should quickly enter `complete` or `idle` without pulling D2.

Alternative considered: load D2 whenever Deluxe mode is selected. The D2 package size makes this too expensive and would penalize documents without D2 content.

### 6. D2 is explicit, lazy, and fallback-first

D2 support should start with explicitly authored ` ```d2 ` blocks or a future companion-D2 mechanism. Ordinary unlabeled ASCII fences remain Code Figures. If D2 fails, times out, or is unavailable, the block keeps its Code Figure rendering and may show a quiet enhancement failure note.

Alternative considered: detect ASCII box drawings and auto-convert to D2. That is attractive for demos, but arbitrary ASCII diagrams do not carry enough semantic information for reliable conversion.

### 7. Persist preference, not enhancement results

Store the user's rendering preference in the same local state envelope as theme preference. Do not persist generated SVG or enhancement results in localStorage initially; cache them in-memory by document path + block source hash during the current session.

Alternative considered: persist rendered SVG to localStorage. This risks storage bloat and stale renderer output across library changes.

### 8. Keep status compact and non-blocking

The reader bar can show subtle states such as `Deluxe`, `Enhancing`, or `Partial`, but block-level failures should not become noisy unless the user inspects the block. A failed enhancement must not replace readable content with an error-only surface.

Alternative considered: show a global error banner for any Deluxe failure. That overstates local renderer failures and distracts from successful reading.

## Risks / Trade-offs

- [Risk] Adding Reader controls to the main bar may make it feel like a toolbar. -> Mitigation: keep controls compact, right-aligned, subdued, and limited to whole-reader preferences.
- [Risk] Deluxe mode may imply all documents will look dramatically better. -> Mitigation: show it as an enhancement profile and allow `complete` with no upgraded blocks when no compatible targets exist.
- [Risk] D2 can add large dependency and runtime cost. -> Mitigation: lazy load only for explicit D2 targets and keep D2 out of the standard startup path.
- [Risk] Async renderer results can race with document switches. -> Mitigation: use `enhancementRun` to ignore stale results.
- [Risk] Existing tests assert theme controls are absent from the main reading bar. -> Mitigation: update the spec and verification to distinguish compact Reader preference controls from persistent document-management or outline controls.
- [Risk] Users may not understand Standard vs Deluxe labels. -> Mitigation: use clear menu labels and optional compact status text, avoiding renderer-specific terms such as "D2" in the top-level control.

## Migration Plan

1. Add rendering preference to frontend state with default `standard`.
2. Extend stored reader state with `renderingPreference`; preserve older stored states by defaulting missing values.
3. Add compact Reader preference controls to the reading bar for rendering and theme.
4. Remove or duplicate-then-remove theme preference from the switcher header so the final UI has one top-level theme entry.
5. Add enhancement lifecycle state and a no-op enhancement planner for Standard/Deluxe shell.
6. Add browser verification that Standard renders immediately and Deluxe state changes do not block the page.
7. Add D2 renderer only as a later slice or guarded task, loaded lazily for explicit D2 blocks.
8. Add fallback/timeout behavior before enabling any expensive renderer.

Rollback is straightforward: hide the rendering control, default to `standard`, and keep existing Standard rendering behavior. Stored `renderingPreference` can be ignored if the feature is reverted.

## Open Questions

- Should the top-level rendering control label read `Standard/Deluxe`, `Fast/Rich`, or `Normal/Enhanced`?
- Should Deluxe preference persist per root, globally, or per document? Initial implementation should follow the existing root-scoped storage pattern unless user testing shows otherwise.
- Should explicit `d2` blocks auto-render in Standard mode, or require Deluxe? Initial recommendation: D2 belongs to Deluxe so Standard remains predictable and fast.
- Should D2 renderer be client-side only, server-side only, or hybrid? The current evaluation favors not committing to browser-side D2 until compatibility is proven.

