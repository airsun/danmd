## Why

`danmd` already reuses one background service, but repeated CLI or skill-triggered opens still invoke the platform browser open command. In Codex sessions this makes the user experience feel like repeated page launches instead of one reading workspace being updated.

## What Changes

- Stop invoking the platform browser open command when an existing live `danmd` instance is reused.
- Keep first-launch browser opening behavior for direct CLI use unless `--no-open` is supplied.
- Make the global `danmd-open-docs` skill default to `--no-open` so Codex can decide how to present the already-running reader.
- Add an explicit skill/router opt-in for platform browser opening.
- Use stable generated docset directories for multi-document router selections instead of timestamp-only temporary roots.
- Extend verification around open-policy decisions, service reuse, and stable generated docsets.

## Capabilities

### New Capabilities
- `danmd-open-handoff`: Defines host-aware document opening handoff between the global skill/router, CLI service reuse, and browser/page presentation.

### Modified Capabilities
- `mermaid-focused-reading`: Refines command-line launch behavior so repeated launches reuse the service without forcing another platform browser open.

## Impact

- CLI launch policy in `src/cli.mjs`.
- Verification in `scripts/verify.js`.
- Global user skill files under `/Users/gunegg/.codex/skills/danmd-open-docs`.
- Generated temporary docset paths under the OS temp directory.
