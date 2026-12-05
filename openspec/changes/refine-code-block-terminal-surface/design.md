## Context

`add-code-block-focused-reading` gave code blocks first-class behavior: syntax highlighting, inline Code Figures, copy actions, Code Focus, line numbers, wrap/no-wrap, density controls, and mobile verification. The resulting surface is functional, but visually it still inherits much of the document-object language used by Mermaid and tables: soft card boundaries, 8px radius, gentle shadows, paper-like panels, and pill controls.

The next refinement should keep the code-reading behavior intact while changing the visual grammar. Code blocks should feel like flat terminal reading panes: inspectable, compact, and precise. This is a surface treatment, not a terminal emulator or IDE.

## Goals / Non-Goals

**Goals:**

- Make inline Code Figures visually flatter, squarer, and more terminal-like.
- Make Code Focus read as a terminal pane with document/status context and stable line coordinates.
- Replace soft pill controls with compact command-style controls.
- Tune syntax colors toward a restrained retro palette while preserving light/dark contrast.
- Preserve existing highlighter, copy, wrap, density, return, and overflow behavior.
- Keep the terminal metaphor readable and quiet inside the broader Markdown reader.

**Non-Goals:**

- Running code, editing code, terminal input, shell prompts, command execution, diagnostics, tabs, split panes, minimaps, search, folding, formatting, or generated explanations.
- Animated CRT effects, blinking cursors, heavy scanlines, glitch effects, or decorative noise that reduces readability.
- Changing Markdown parsing, code block identity, highlight.js integration, served vendor assets, or copy source behavior.
- Restyling tables, Mermaid figures, the reading bar, or global reader layout beyond variables needed for code surfaces.

## Decisions

### 1. Treat terminal style as object identity, not a global theme

Only Code Figure and Code Focus surfaces should adopt the terminal visual grammar. The rest of `danmd` should remain a calm Markdown reader. This keeps code blocks distinct without turning the whole app into a terminal skin.

Alternative considered: add a global "terminal theme" for the reader. That is too broad and would affect unrelated reading surfaces such as prose, Mermaid, and tables.

### 2. Flatten shape before adding retro detail

The primary visual shift should come from:

- lower radius, ideally `0-2px`
- 1px hard borders
- minimal or no shadow
- tighter top chrome
- monospaced metadata/controls
- status-line framing

Retro detail should be secondary. Avoid decorative scanlines, bokeh, gradient effects, and anything animated.

Alternative considered: add CRT scanlines and phosphor glow. That creates a strong vibe quickly, but it competes with code legibility and ages poorly.

### 3. Use command-style controls

Inline Code Figure controls should shift from normal UI buttons to compact command labels, such as `[copy]` and `[focus]`, styled as low-height terminal controls. Code Focus controls can use `[wrap:on]`, `[density:compact]`, `[copy]`, and `[esc]` or equivalent stateful command labels.

The controls remain buttons semantically. Only their presentation changes.

Alternative considered: hide controls until hover. Current behavior benefits from discoverability, and terminal-style controls are compact enough to remain visible.

### 4. Strengthen line coordinates in Focus

Code Focus already renders line numbers. This change should style them as terminal coordinates:

- fixed-width numeric column
- tabular numerals
- subtle separator such as a hard vertical rule
- sticky behavior preserved for horizontal scroll
- no excessive gutter blockiness

If the markup needs a tiny adjustment to include padded line labels like `001`, keep it local to code focus rendering.

Alternative considered: show line numbers inline in Read Mode too. That would make ordinary reading noisier; keep line coordinates Focus-first.

### 5. Tune syntax palette with restrained retro tokens

Reuse existing project-owned syntax classes, but retune variables:

- comments: dim graphite/olive
- keywords: muted violet
- strings/additions: phosphor green, not neon
- numbers: amber
- titles/functions: cyan
- attributes/meta: brass or muted yellow
- deletions: restrained red

Light theme should feel like faded terminal paper; dark theme should feel like graphite terminal glass. Both must remain readable without harsh black/white contrast.

### 6. Keep verification visual but testable

Browser verification should assert behavior and measurable surface properties:

- Code Figure radius is small.
- Code Figure does not use the previous soft-object shadow as a primary boundary.
- Inline command controls are present and compact.
- Code Focus line numbers remain sticky and aligned.
- Light and dark code surfaces remain readable.
- Banned IDE/terminal-emulator controls are absent.
- Desktop and mobile do not create page-level horizontal overflow.

Screenshots should be kept for human QA, especially dark desktop and mobile Code Focus.

## Risks / Trade-offs

- [Risk] Terminal styling can overpower prose-heavy Markdown reading. -> Mitigation: scope the treatment to code surfaces and keep controls compact.
- [Risk] Retro colors can become novelty rather than readability. -> Mitigation: verify contrast and avoid strong glow/neon effects.
- [Risk] Removing soft shadows can make code blocks blend into the page. -> Mitigation: use hard borders, a distinct top status line, and subtle terminal surface fill.
- [Risk] Command-style controls may be less obvious to non-technical readers. -> Mitigation: keep labels plain and visible, and preserve button semantics.
- [Risk] Padded line numbers can require markup changes. -> Mitigation: keep any formatting local to `renderFocusCode` and preserve existing copy/source behavior.

## Migration Plan

This is an additive visual refinement. No data migration is required.

Implementation should proceed in slices:

1. Add CSS variables for terminal surfaces, line coordinate colors, and retuned syntax palette.
2. Restyle inline Code Figures with flat terminal frame, compact chrome, low radius, contained overflow, and command controls.
3. Restyle Code Focus with terminal status/pane treatment, line coordinate gutter, compact command controls, and mobile fit.
4. Add small markup adjustments only if needed for command labels or padded line coordinates.
5. Extend browser verification for terminal surface properties, readable contrast, absence of IDE/emulator controls, and desktop/mobile screenshots.
6. Run default and browser verification.

Rollback is straightforward: restore the previous Code Figure and Code Focus CSS while leaving the code-reading behavior intact.

## Open Questions

- Should line numbers display as `1` or padded coordinates like `001` in Code Focus?
- Should inline controls use bracket labels (`[copy]`) or command-like text without brackets (`copy`, `focus`)?
- Should terminal styling be identical in light and dark themes, or should light mode read more like "faded terminal paper" while dark mode reads more like "graphite terminal glass"?
