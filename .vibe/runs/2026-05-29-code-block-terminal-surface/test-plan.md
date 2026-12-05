# Test Plan

Commands:

```bash
npm run verify
```

```bash
NODE_PATH=/Users/gunegg/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules npm run verify -- --browser
```

Coverage:

- Server API, fixture discovery, file reads, static assets.
- CLI launch and single background instance behavior.
- Browser reader behavior across light/dark, desktop/mobile, Mermaid, Table Focus, Code Focus, copy/source/error fallback.
- Code terminal surface visual metrics and behavior preservation.

