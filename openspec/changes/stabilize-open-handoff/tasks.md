## 1. CLI Open Policy

- [x] 1.1 Add an explicit open-policy helper for CLI launch behavior.
- [x] 1.2 Open the platform browser only when a new service is started and `--no-open` is not set.
- [x] 1.3 Preserve existing service reuse, `/api/open` handoff, and one-line URL output.

## 2. Skill Router Handoff

- [x] 2.1 Make `danmd-open-docs` default to `--no-open`.
- [x] 2.2 Add an explicit `--open` option for callers that want platform browser opening.
- [x] 2.3 Update global skill instructions to describe the host-aware handoff.

## 3. Stable Generated Docsets

- [x] 3.1 Replace timestamp-only generated docset roots with stable roots derived from project and selected files.
- [x] 3.2 Preserve aggregate `README.md` content generation for multi-document selections.

## 4. Verification

- [x] 4.1 Extend CLI verification for open-policy decisions.
- [x] 4.2 Extend router verification for default `--no-open`, explicit `--open`, and stable docset paths.
- [x] 4.3 Run `npm run verify` and OpenSpec validation.
