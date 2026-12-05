# Test Plan

## Automated

- Run `npm run verify`.
- Use `node --check` on modified JavaScript files.

## Browser

- Try `npm run verify -- --browser` if Playwright is installed.
- If not installed, start temporary local servers and verify with the in-app Browser:
  - demo workspace still renders.
  - OpenSpec directory mode Related returns prefixed change files.
  - Vibe runs directory mode Related returns prefixed run files.
