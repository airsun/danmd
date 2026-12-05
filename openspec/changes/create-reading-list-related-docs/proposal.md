## Why

`danmd` currently treats recently opened documents, transient navigation, and the user's active reading context as one loose `openDocs` list. This makes repeated CLI/skill opens feel like file launching rather than a single reading workspace, and it leaves no clear place for contextual document suggestions such as same-directory Markdown files or paired OpenSpec artifacts.

## What Changes

- Introduce a persistent, deduplicated **Reading List** as the user's active reading workspace.
- Distinguish **Related Docs** suggestions from Reading List state.
- Ensure repeated `danmd <file>` or skill-based opens reuse the same service and page, add or activate the target document in the Reading List, and never duplicate it.
- Add close behavior for Reading List entries without conflating "close document" with "stop danmd service".
- Replace the current transient open-docs concept with a left-side reading surface that can support fast switching and contextual suggestions.
- Define Related Docs sources such as same-directory Markdown files, OpenSpec change companions, Vibe run phase artifacts, and Markdown links from the current document.

## Capabilities

### New Capabilities

- `reading-workspace`: Defines the single-page reading workspace, persistent Reading List, document close semantics, and Related Docs suggestions.

### Modified Capabilities

- `mermaid-focused-reading`: Clarifies that repeated command-line launches update the single reading workspace and active Reading List rather than acting as independent document opens.

## Impact

- Frontend state model in `public/app.js` for active document, persisted Reading List, document switching, and related suggestions.
- Reader layout and navigation styling in `public/styles.css`.
- Local service handoff behavior in `src/cli.mjs`, `src/server.mjs`, and `src/instance.mjs` if session state needs to move server-side.
- Verification in `scripts/verify.js` for single-service reuse, single-page update, Reading List deduplication, close behavior, and Related Docs separation.
