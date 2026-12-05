# Test Plan: Reader Browser Identity

## Commands

- `node --check public/app.js`
- `node --check scripts/verify.js`
- `node --check src/files.mjs`
- `npm run verify`
- `npm run verify -- --browser`

## Coverage

- Static favicon reference and serving.
- Manual preview page at `/favicon-preview.html` for size readability checks.
- Browser title in active document state.
- Browser title after switching documents.
- Browser title in focus mode and after closing focus.
- Browser title with no active document.
- Related Docs stability for OpenSpec and Vibe directory entry points.
