# Implementation Report

## Changed

- `src/files.mjs`: file mode now appends missing `defaultDocument` to scanned file lists.
- `src/cli.mjs`: `--open` is honored for both new and reused instances.
- `public/app.js`: `loadDocument` is guarded by `loadRun`; failures prune missing docs, keep previous valid state when possible, and show `reader-notice`.
- `public/app.js`: Related companion matching now resolves OpenSpec/Vibe prefixes from active path plus context root.
- `public/styles.css`: added compact notice styling.
- `scripts/verify.js`: added hidden file assertions and optional browser assertions for directory companion/failure behavior.

## Notes

Directory scan caching and startup scan reduction were left out of scope for this pass.
