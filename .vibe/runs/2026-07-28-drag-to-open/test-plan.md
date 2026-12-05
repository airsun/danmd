# Test Plan

## Automated Product Checks

1. Syntax-check the browser module with `node --check public/app.js`.
2. Run `npm run verify` for server, file discovery, CLI handoff and non-browser regressions.
3. Run the full Playwright-backed suite with bundled workspace dependencies:

   `NODE_PATH=/Users/gunegg/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules npm run verify -- --browser`

4. Cover drop target presence/active feedback, Markdown and TSX rendering, root invariance, switch/reopen, close cleanup, refresh cleanup, same-name independence, invalid transfers, read failure and outside-zone navigation suppression.
5. Mutation-check the active feedback assertion by temporarily disabling the active class and observing the expected failure, then restore and rerun green.

## Local Executable Checks

1. Run `npm link`.
2. Resolve the global `danmd` symlink to this workspace.
3. Start the real command against `tests/fixtures/README.md` with an isolated `DANMD_RUNTIME_DIR`.
4. Read `/api/context` and `/api/file?path=README.md`.
5. Stop the isolated instance and remove its temporary runtime directory.
