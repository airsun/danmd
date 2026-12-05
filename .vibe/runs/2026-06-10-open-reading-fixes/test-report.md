# Test Report

## Automated

- `npm run verify`: pass.
- `node --check public/app.js`: pass.
- `node --check src/files.mjs && node --check src/cli.mjs && node --check scripts/verify.js`: pass.

## Browser

- `npm run verify -- --browser`: blocked because this project environment does not have Playwright installed.
- In-app Browser smoke:
  - demo workspace rendered README with Reading count 1 and Related entries.
  - OpenSpec fixture root showed Related entries:
    - `openspec/changes/checkout-routing/specs/reading-workspace/spec.md`
    - `openspec/changes/checkout-routing/design.md`
    - `openspec/changes/checkout-routing/tasks.md`
  - `.vibe/runs` fixture root showed Related entries:
    - `2026-05-30-checkout-routing/task-brief.md`
    - `2026-05-30-checkout-routing/spec.md`
    - `2026-05-30-checkout-routing/implementation-plan.md`
    - `2026-05-30-checkout-routing/test-report.md`
