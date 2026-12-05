# Implementation Report

## Completed

- Created global skill at `/Users/gunegg/.codex/skills/danmd-open-docs`.
- Added `SKILL.md` with trigger conditions, routing rules, searched paths, and dependency behavior.
- Added `scripts/open-workflow-docs.mjs` to route natural-language document requests to Markdown files.
- Added `agents/openai.yaml` metadata with `$danmd-open-docs` default prompt.
- Removed the temporary project-local skill files after installing the global skill.

## Notes

- The skill is intentionally global; it works across projects that use OpenSpec, Vibe, or ordinary Markdown docs.
- It does not require modifying `danmd` itself.
