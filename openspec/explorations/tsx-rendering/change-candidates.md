# TSX Rendering Exploration Change Candidates

## Topic

- topic id: `tsx-rendering`
- source run: `.vibe/runs/2026-06-10-tsx-rendering/`

## Candidate Summary

| Candidate | Goal | Scope | Maturity | Recommendation |
|---|---|---|---|---|
| `add-tsx-source-document-reading` | Open `.tsx` files directly as whole source documents for reading | File kind model, source API payload, TSX source renderer, highlighting/fallback | selected | Recommended next formal change. |
| `add-tsx-code-reading` | Treat TS/TSX fenced blocks as first-class readable code surfaces | Highlighting, aliases, fixtures | adjacent | Fold into selected change only if small. |
| `add-markdown-tsx-preview-deluxe-renderer` | Preview explicit TSX snippets inside Markdown through Deluxe mode | Transform, React runtime, sandboxed iframe, fallback | deferred | Not the user-selected direction. |

## Candidates

### Candidate: `add-tsx-source-document-reading`

**Goal**

Allow `danmd Component.tsx` to open a TSX file directly and render the whole file as a readable source document without executing it.

**Why Now**

The user clarified that the target is whole-file TSX reading. This is a coherent product extension: `danmd` stays a reader, but gains a source-document lane beside its Markdown-document lane.

**Scope**

- In: introduce a document kind for Markdown vs source documents.
- In: allow direct `.tsx` file launch.
- In: return source document payloads from file APIs without routing them through `readMarkdownFile`.
- In: render TSX source with highlighted code, line numbers, copy, contained overflow, and reading-bar identity.
- In: preserve fallback to escaped plain source when highlighting fails.
- Out: executing TSX, React preview, transform/bundling, HMR, typechecking, editing, LSP, and full IDE navigation.

**Likely Capabilities**

- `source-document-reading`: new capability for source file documents.
- `tsx-source-document-reading`: TSX-specific source rendering and launch behavior.

**Evidence**

- `createLaunchContext()` currently rejects non-Markdown files, so direct `.tsx` needs a file-kind change.
- `renderMarkdown()` assumes Markdown content, so TSX needs a separate source renderer.
- Existing Code Focus/Code Figure behavior provides reusable source-reading affordances.

**Risks / Unknowns**

- Directory mode could become noisy if it includes too many source files.
- Whole-file source layout needs to feel like reading, not an editor.
- Highlight.js TSX support and vendor asset path need verification.
- Related-doc suggestions need file-kind awareness.

**Recommended Next Step**

Create a formal OpenSpec change for `add-tsx-source-document-reading`.

### Candidate: `add-tsx-code-reading`

**Goal**

Make TSX fenced blocks in Markdown pleasant to read without executing them.

**Why Now**

It is adjacent to whole-file source reading because both need TS/TSX highlighter support.

**Scope**

- In: add TypeScript/TSX language support to the curated Highlight.js set; support `ts`, `tsx`, and likely `typescript` aliases; add fixture/demo coverage.
- In: keep copy and Code Focus behavior exactly source-based.
- Out: direct `.tsx` file opening unless included in `add-tsx-source-document-reading`.

**Likely Capabilities**

- `code-block-focused-reading`: TS/TSX syntax highlighting and fallback behavior.

**Evidence**

- Existing Code Figure path already handles supported fenced code languages.
- Current `CODE_LANGUAGES` does not include TypeScript or TSX aliases.

**Risks / Unknowns**

- Highlight.js language module availability and browser asset path need verification.
- `tsx` highlighting may require TypeScript grammar rather than a distinct TSX grammar, depending on Highlight.js support.

**Recommended Next Step**

Fold into the selected source-document change if it does not blur scope.

### Candidate: `add-markdown-tsx-preview-deluxe-renderer`

**Goal**

Allow explicitly authored TSX snippets in Markdown to render as component previews in Deluxe mode.

**Why Now**

The existing `Standard` / `Deluxe` pipeline is designed for async high-cost enhancements. TSX preview is a natural fit only if it is explicit, lazy, and fallback-first.

**Scope**

- In: recognize explicit TSX preview fences, such as `tsx preview` or `tsx-preview`.
- In: render Standard Code Figure first.
- In: plan TSX preview targets in Deluxe mode.
- In: load transform/runtime assets only after compatible targets exist.
- In: render preview inside a sandboxed iframe with local failure state.
- Out: arbitrary project app bootstrapping, framework-specific loaders, server-side rendering, editing, HMR, network preview workflows.

**Likely Capabilities**

- `reader-rendering-mode`: add TSX preview as another Deluxe renderer.
- `tsx-preview-rendering`: new capability for explicit TSX preview targets and sandbox lifecycle.

**Evidence**

- `planDeluxeEnhancements()` already scans Code Figures and plans explicit renderer targets.
- Existing Deluxe contract requires Standard first paint, target planning, cancellation, fallback, and compact status.

**Risks / Unknowns**

- Executing TSX means executing user/project code.
- Browser-side transform may add significant payload.
- React/runtime dependency strategy is undecided.
- Local import resolution can balloon into a dev-server problem.
- Sandbox design must prevent preview code from mutating the reader page.

**Recommended Next Step**

Continue design exploration before creating the formal change. The key decision is whether V1 preview supports only self-contained TSX.

## Deferred Ideas

- MDX support.
- Project import graph preview.
- Typechecking diagnostics.
- Component prop controls.
- Snapshot/image export of component previews.
- Direct React component preview for `.tsx` files.
