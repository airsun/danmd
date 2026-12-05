# Delivery Summary

## Delivered

Implemented danmd V1 MVP as a local Mermaid-focused Markdown reader.

## How To Run

```bash
npm install
npm run demo
npm run demo:no-open
npm run open -- README.md
npm run open -- docs/
npm run open -- .
```

Use `--no-open` to start the local server without opening a browser.
Each normal invocation prints one service-address line and returns to the shell.
Repeated invocations reuse the same background service.

Stop the service:

```bash
npm run open -- --stop
danmd --stop
```

## Install Or Link

```bash
npm link
danmd README.md
danmd docs/
npm unlink -g danmd
```

For a global install from this checkout:

```bash
npm install -g .
```

## Verification

- Default verification passed.
- Browser verification passed with desktop and mobile coverage.
- Single-instance CLI verification passed.
- OpenSpec apply progress: 46/46 tasks complete.

## Residual Risk

- Readable-first diagram scaling is heuristic and should be tuned with real Mermaid-heavy docs.
- Full browser verification requires Playwright to be available when running `npm run verify -- --browser`.
