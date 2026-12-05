## Why

Markdown readers and previews commonly treat Mermaid support as a rendering checkbox: a code block becomes a diagram, but complex technical diagrams often remain too small, too dense, or too detached from the surrounding reading flow. `danmd` needs a V1 that is shaped around reading the current local Markdown document and moving cleanly from text reading into focused Mermaid diagram inspection.

## What Changes

- Introduce a local Markdown reader that can be launched from the command line with a file or directory and opened in the browser through a local server.
- Make the current document the primary visual and interaction focus, with navigation, tabs, and system controls kept secondary to the reading experience.
- Render Mermaid code blocks as low-distraction figures inside the Markdown reading flow.
- Add a Diagram Focus experience for Mermaid figures so users can inspect diagrams in a dedicated view.
- Prioritize diagram readability over full-diagram fitting: if a complex diagram cannot be shown fully while remaining legible, the focused view should default to a clear local view and provide separate whole-diagram context.
- Preserve reading continuity by returning from Diagram Focus to the original document position.
- Handle Mermaid render failures locally within the affected figure by showing the error and source without breaking the rest of the document.

## Capabilities

### New Capabilities

- `mermaid-focused-reading`: Covers command-line launch of a local browser-based Markdown reader, current-document-centered reading, low-distraction Mermaid figures, Diagram Focus, readable-first diagram viewing, source/error fallback, and return-to-reading continuity.

### Modified Capabilities

- None.

## Impact

- Adds a new application surface for `danmd`: CLI entrypoint, local server, browser UI, Markdown rendering, Mermaid rendering, and client-side reading state.
- Introduces runtime dependencies for a lightweight Node-based local server, browser frontend, Markdown parsing, Mermaid rendering, and file access/watch behavior.
- Does not introduce Markdown editing, Mermaid editing, Git integration, remote document loading, Electron packaging, or a heavy file-management interface in V1.
