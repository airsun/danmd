## 1. Project Scaffold

- [x] 1.1 Create the Node package structure for the `danmd` CLI, local server, and browser UI.
- [x] 1.2 Add MVP dependencies for CLI parsing, local HTTP serving, Markdown parsing, browser UI rendering, Mermaid rendering, and local file access.
- [x] 1.3 Add development scripts for running the local reader, building the browser UI, and running verification.

## 2. CLI And Local Server

- [x] 2.1 Implement `danmd <file-or-directory>` argument parsing and path resolution.
- [x] 2.2 Implement local server startup on a loopback address with available-port selection.
- [x] 2.3 Implement browser opening for the local reader URL.
- [x] 2.4 Implement `GET /api/context` with startup path, root path, launch mode, and default document.
- [x] 2.5 Implement `GET /api/files` for Markdown document discovery under the opened root.
- [x] 2.6 Implement `GET /api/file?path=...` with root-relative path validation and Markdown file content loading.

## 3. Current Document Reader

- [x] 3.1 Build the browser reader shell with the current document as the primary visual focus.
- [x] 3.2 Render Markdown content with readable typography, code blocks, headings, and links.
- [x] 3.3 Show lightweight current-document context such as document name and reading progress or current section.
- [x] 3.4 Avoid permanent heavy file tree, IDE-style tab strip, server status panel, or dashboard-style layout in the default reading view.

## 4. Document Switching And Reading State

- [x] 4.1 Implement a transient document switcher for available or recently opened Markdown documents.
- [x] 4.2 Select an initial document for directory launches using a deterministic default.
- [x] 4.3 Track multiple open or recent documents as lightweight reading context.
- [x] 4.4 Persist best-effort active document and scroll position per document in browser storage.

## 5. Mermaid Figure Rendering

- [x] 5.1 Detect fenced `mermaid` code blocks during Markdown rendering.
- [x] 5.2 Render each Mermaid block as a low-distraction inline figure in the reading flow.
- [x] 5.3 Add a lightweight focus affordance for each Mermaid figure without showing a heavy persistent toolbar.
- [x] 5.4 Isolate Mermaid render failures to the affected figure and show error plus source for that figure.

## 6. Diagram Focus

- [x] 6.1 Implement Diagram Focus entry from a Mermaid figure with source document and source figure context.
- [x] 6.2 Render the focused diagram as the primary visual object outside the normal document layout.
- [x] 6.3 Implement readable-first initial scaling based on SVG size and focus viewport size.
- [x] 6.4 Implement pan and zoom controls for the focused diagram.
- [x] 6.5 Implement a readable reset control that restores a scale intended for clear diagram reading.
- [x] 6.6 Implement source view for the focused Mermaid diagram.
- [x] 6.7 Implement whole-diagram context through an overview, minimap, or equivalent overview state.
- [x] 6.8 Implement exit behavior that returns to the source document near the original Mermaid figure.

## 7. Verification

- [x] 7.1 Add fixture Markdown documents covering plain Markdown, valid Mermaid, large Mermaid, and invalid Mermaid.
- [x] 7.2 Verify launching with a single Markdown file opens that file as the current document.
- [x] 7.3 Verify launching with a directory discovers Markdown files and selects an initial document.
- [x] 7.4 Verify the default reader view visually prioritizes the current document over navigation and system controls.
- [x] 7.5 Verify Mermaid figures render inline and failed Mermaid blocks do not break the rest of the document.
- [x] 7.6 Verify Diagram Focus prioritizes readable scale over forced full-diagram fit for a large diagram.
- [x] 7.7 Verify pan, zoom, readable reset, overview, source view, and Esc return behavior in Diagram Focus.
- [x] 7.8 Run the project verification command and record any remaining gaps before implementation is considered complete.

## 8. Productized Trial Experience

- [x] 8.1 Add a realistic demo workspace separate from engineering fixtures.
- [x] 8.2 Add product-oriented commands for opening the demo workspace.
- [x] 8.3 Add project README usage guidance for demo, real document launch, and verification.
- [x] 8.4 Verify browser checks against the demo workspace so the test path exercises a product-like reading flow.

## 9. Single Instance CLI Lifecycle

- [x] 9.1 Implement a reusable background service instance for `danmd` commands.
- [x] 9.2 Make repeated CLI invocations reuse the same service address and retarget the running instance.
- [x] 9.3 Make normal CLI invocations print one service-address line and return to the command line.
- [x] 9.4 Add a stop command for shutting down the background service.
- [x] 9.5 Verify repeated CLI invocations reuse one instance and update the current document context.
