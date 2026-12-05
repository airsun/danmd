## 1. Reader Preference State

- [x] 1.1 Add `renderingPreference` to frontend state with `standard` as the default.
- [x] 1.2 Persist and restore `renderingPreference` with the existing local reader storage model.
- [x] 1.3 Preserve migration compatibility when stored state does not include `renderingPreference`.
- [x] 1.4 Add enhancement lifecycle state fields for `idle`, `planning`, `enhancing`, `partial`, `complete`, and `failed`.
- [x] 1.5 Add a run/version guard so stale enhancement results cannot mutate a newer document or mode.

## 2. Top-Level Reader Controls

- [x] 2.1 Add a compact rendering mode control to the main reading bar.
- [x] 2.2 Move or mirror theme preference into the main reading bar as a compact Reader preference control.
- [x] 2.3 Remove the final duplicate theme control from the document switcher if the main bar control fully replaces it.
- [x] 2.4 Keep Reader preference controls visually subordinate to reading content and compact on desktop.
- [x] 2.5 Ensure mobile layout keeps preference controls visible without overlapping document content or the reading rail.
- [x] 2.6 Update menu labels and aria attributes for rendering and theme controls.

## 3. Standard / Deluxe Behavior

- [x] 3.1 Ensure Standard mode uses the existing Markdown, Mermaid, table, and code rendering path.
- [x] 3.2 Ensure documents with stored Deluxe preference still display Standard-rendered content before enhancement starts.
- [x] 3.3 Implement switching from Deluxe back to Standard by ignoring or cancelling pending enhancement work.
- [x] 3.4 Display compact non-blocking enhancement status in or near the rendering mode control.
- [x] 3.5 Ensure the document remains readable if enhancement status is `partial` or `failed`.

## 4. Enhancement Pipeline Shell

- [x] 4.1 Add an enhancement planner that scans the current rendered document for compatible Deluxe targets.
- [x] 4.2 Make the initial planner avoid loading expensive renderer assets when no compatible targets exist.
- [x] 4.3 Recognize explicit `d2` fences as planned D2 candidates without rendering them yet if D2 support is deferred.
- [x] 4.4 Keep ordinary unlabeled and non-D2 ASCII code blocks in the Standard code-reading path.
- [x] 4.5 Add per-block fallback metadata or classes for future enhanced blocks.
- [x] 4.6 Cache enhancement results in memory by document path and block source hash when a renderer is available.

## 5. D2 Boundary

- [x] 5.1 Keep D2 out of the initial startup path.
- [x] 5.2 Do not add eager D2 browser bundle loading.
- [x] 5.3 If D2 renderer support is included in this implementation, load it lazily only after the planner finds explicit `d2` targets.
- [x] 5.4 If D2 renderer support is deferred, leave explicit D2 targets as Standard code blocks with the planner contract in place.
- [x] 5.5 Preserve Standard fallback when D2 rendering fails, times out, or is unavailable.

## 6. Verification

- [x] 6.1 Verify the rendering mode control is visible in the main reader bar.
- [x] 6.2 Verify theme preference is visible from the main reader bar with the document switcher closed.
- [x] 6.3 Verify Standard mode remains the default for fresh state.
- [x] 6.4 Verify rendering preference persists and restores.
- [x] 6.5 Verify stored Deluxe preference does not block Standard content visibility.
- [x] 6.6 Verify switching Deluxe to Standard ignores pending enhancement results.
- [x] 6.7 Verify documents without Deluxe targets do not load expensive renderer assets.
- [x] 6.8 Verify unlabeled ASCII fences are not automatically treated as D2.
- [x] 6.9 Verify top-bar controls do not overlap on desktop or mobile.
- [x] 6.10 Run default verification and browser verification.
