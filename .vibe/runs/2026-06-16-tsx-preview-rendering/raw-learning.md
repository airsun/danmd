# Raw Learning: TSX Preview Rendering

- For this no-build browser SPA, iframe `srcdoc` plus Babel standalone is enough for useful V1 file-level TSX document rendering.
- Request-level Playwright events were not reliable evidence for srcdoc iframe vendor loading in this environment; iframe-local runtime globals plus rendered output gave stronger verification.
- The clean product rule is file-level: `.tsx` files render; `tsx` fences inside Markdown are code. This avoids explaining TSX as a dual-mode document to the user.
- Keeping source reading below the rendered TSX document keeps the feature useful when rendering fails because of unsupported imports or component assumptions.
