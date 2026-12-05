# Design

## Shape

Create a global skill named `danmd-open-docs` with:

- `SKILL.md`: trigger guidance and usage rules
- `agents/openai.yaml`: Codex UI metadata
- `scripts/open-workflow-docs.mjs`: deterministic Markdown artifact router

## Routing

The router walks upward from `cwd` to find a project root, then collects candidates from:

- `openspec/changes/*`
- `openspec/explorations/*`
- `.vibe/runs/*`
- common project docs

Candidates are scored by explicit `--change` / `--run`, phase alias, query text, artifact source priority, and recency.

## Opening

The script resolves `danmd` in this order:

1. `$DANMD_BIN`
2. local `bin/danmd.mjs` when the current project is the `danmd` repo
3. global `danmd` command

Multiple selected files are merged into a temporary `README.md` so `danmd` can show the whole set as one readable document.
