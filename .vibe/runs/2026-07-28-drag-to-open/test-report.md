# Test Report

Date: 2026-07-28

## TDD Evidence

- Initial browser RED: failed at `document switcher exposes one drop-to-open target; expected 1, got 0`.
- Active-state mutation RED: after temporarily disabling active-class application, failed at `supported file drag visibly activates the response area; expected 1, got 0`.
- Review regression RED: delayed `slow.md` completed after `fast.md` and incorrectly replaced the latest active document; the test failed at `.rail-doc.is-current .rail-doc-name includes fast.md`.
- Both production behaviors were restored/implemented before the final green run.

## Final Automated Results

- `node --check public/app.js`: exit 0.
- `npm run verify`: exit 0; seven PASS lines and the expected browser-mode SKIP.
- Full `npm run verify -- --browser` with bundled Playwright runtime: exit 0; seven server/CLI PASS lines plus one complete browser PASS line.
- Browser coverage includes the slow-A/fast-B generation race, all accepted Markdown extensions, and closing an inactive temporary entry.
- `openspec validate add-drag-to-open --strict`: valid.
- OpenSpec apply progress: 6/6 tasks complete.

## Visual QA

- Screenshot: `/tmp/danmd-drop-to-open-active.png`.
- Observed: one compact response row at the top of the switcher list; active state uses the existing accent color, does not add buttons, badges, helper copy or animation, and preserves current list hierarchy.

## Local Executable Result

- `npm link`: exit 0, package up to date, zero reported vulnerabilities.
- Resolved global executable: `/Users/gunegg/.nvm/versions/node/v24.11.1/bin/danmd` -> current workspace package.
- Final isolated real-command smoke: `danmd tests/fixtures/README.md --no-open` started `http://127.0.0.1:52448/` outside the restricted sandbox.
- `/api/context`: file mode, target `tests/fixtures/README.md`, root `tests/fixtures`.
- `/api/file?path=README.md`: Markdown payload titled `Danmd Fixture Home` with expected fixture content.
- The final instance-served `/app.js` contains `.drop-open-zone`, `dropRun`, and the post-read generation checks; the resolved executable path is `/Users/gunegg/Works/vibe-me/danmd/bin/danmd.mjs`.
- Isolated instance stopped successfully and temporary runtime directory removed.

## Environmental Note

The first direct smoke inside the restricted sandbox failed with `listen EPERM: operation not permitted 127.0.0.1`. A foreground reproduction confirmed the sandbox loopback restriction; rerunning the same isolated command with approved local execution permission passed.
