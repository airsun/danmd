# Test Report

## Commands

```bash
node /Users/gunegg/.codex/skills/danmd-open-docs/scripts/open-workflow-docs.mjs "看一下 spec" --dry-run --json
node /Users/gunegg/.codex/skills/danmd-open-docs/scripts/open-workflow-docs.mjs "看一下 design" --dry-run --json
node /Users/gunegg/.codex/skills/danmd-open-docs/scripts/open-workflow-docs.mjs "看文档" --dry-run --json
python3 /Users/gunegg/.codex/skills/.system/skill-creator/scripts/quick_validate.py /Users/gunegg/.codex/skills/danmd-open-docs
```

## Results

- `spec` request selected `openspec/changes/add-table-focus-reading/specs/table-focus-reading/spec.md`.
- `design` request selected `openspec/changes/add-table-focus-reading/design.md`.
- Generic docs request selected the active OpenSpec change document set in proposal/spec/design/tasks order.
- Skill validation passed.
