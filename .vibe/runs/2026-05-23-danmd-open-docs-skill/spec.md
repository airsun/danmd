# Spec

## Requirements

- R1: Skill must trigger for conversational document inspection requests such as "看一下 spec", "看文档", and "show the proposal".
- R2: Skill must infer likely workflow artifacts from current project structure and optional context such as phase, change id, or run id.
- R3: Skill must support OpenSpec change artifacts: `proposal.md`, `design.md`, `tasks.md`, and `specs/**/spec.md`.
- R4: Skill must support Vibe run artifacts under `.vibe/runs/*/*.md`.
- R5: Skill must open one matching file directly, and aggregate multiple matching files into a temporary Markdown document for `danmd`.
- R6: Skill must provide dry-run output for ambiguous requests.

## Acceptance Criteria

- "看一下 spec" in this repo selects `openspec/changes/add-table-focus-reading/specs/table-focus-reading/spec.md`.
- "看一下 design" in this repo selects `openspec/changes/add-table-focus-reading/design.md`.
- "看文档" in this repo selects the active OpenSpec change document set in reading order.
- Skill validates with `quick_validate.py`.
