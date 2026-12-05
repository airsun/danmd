# Implementation Report: Reader Browser Identity

## Changes

- Added `public/favicon.svg` as the browser tab identity for danmd.
- Changed the favicon to a transparent pixel-retro dog avatar with oversized smart glasses and small circuit pixels.
- Added `public/favicon-preview.html` to inspect the icon at 16, 32, 64, and 128px during design review.
- Updated `public/index.html` to serve the SVG favicon.
- Added browser title state helpers in `public/app.js`.
- Updated title behavior for normal reading, focus mode, empty state, and error state.
- Extended `scripts/verify.js` to assert favicon serving and title transitions.
- Updated `src/files.mjs` initial document selection so workflow directories prefer entry documents before companion documents.

## Notes

The entry document change was discovered during full browser verification. It keeps Related Docs visually and behaviorally stable because companion documents are not preloaded into the Reading list by accident.
