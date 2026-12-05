# Implementation Plan: Reader Browser Identity

## Steps

- Add `public/favicon.svg`.
- Reference the favicon from `public/index.html`.
- Add app title helpers to `public/app.js`.
- Call title updates from empty, reader, focus, close-focus, and error flows.
- Extend verification to check favicon serving and browser title transitions.
- Adjust entry document priority for workflow directories.
- Run regular and browser verification.
