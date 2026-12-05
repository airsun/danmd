# Test Report

## Commands Run

```bash
npm run verify
```

Result:

```text
PASS Server API, fixture discovery, file reads, and static assets
PASS Single-file launch context
PASS Product demo workspace launch context
PASS CLI single background instance, one-line URL output, and context handoff
SKIP Browser verification not requested; pass --browser to run it.
```

```bash
NODE_PATH=/Users/gunegg/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules npm run verify -- --browser
```

Result:

```text
PASS Server API, fixture discovery, file reads, and static assets
PASS Single-file launch context
PASS Product demo workspace launch context
PASS CLI single background instance, one-line URL output, and context handoff
PASS Browser reader, Mermaid inline rendering, Diagram Focus, source view, error fallback, and mobile fit
```

Note: Full browser verification was rerun successfully after the single-instance lifecycle change.

## Screenshots

- Desktop screenshot: `/tmp/danmd-desktop.png`
- Mobile screenshot: `/tmp/danmd-mobile.png`

## Result

Pass.
