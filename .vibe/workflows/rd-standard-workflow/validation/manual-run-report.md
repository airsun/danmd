# Manual Validation Run

## 范围

本次 validation 将 `define-rd-standard-workflow` 本身作为标准 R&D workflow 的第一个真实项目任务。

run 只使用 artifacts 与 repository state：

- `openspec/changes/define-rd-standard-workflow/proposal.md`
- `openspec/changes/define-rd-standard-workflow/design.md`
- `openspec/changes/define-rd-standard-workflow/specs/rd-standard-workflow/spec.md`
- `openspec/changes/define-rd-standard-workflow/tasks.md`
- `packages/rd-standard-workflow/**`

## Artifact-Only Flow

| Workflow Phase | Evidence |
|---|---|
| intake | proposal 说明为什么旧 Claude 专属流水线必须升级成标准 R&D package |
| spec | delta spec 定义 phases、personal-lightweight 默认路径、package contract、adapters、gates、signals 与 knowledge feedback |
| solution-design | design artifact 定义 D1-D8 decisions 与 Phase 0 边界 |
| implementation-plan | tasks 文件拆解 package、roles、gates、adapters、signals、knowledge 与 validation |
| implement | `packages/rd-standard-workflow/` 包含 package assets |
| review | 本 validation report 根据 package assets 检查 requirement coverage |
| test-plan | validation tasks 7.1-7.4 定义 required checks |
| test-exec | repository inspection 确认 files 存在且 tasks 已勾选 |
| verify | 见下方 requirement coverage |
| learning | `knowledge/` 下存在 raw learning 与 inspect candidate |

## Runtime Mapping 检查

role definitions 不绑定 mandatory runtime。runtime mapping 被单独声明：

- Claude Code adapter：`adapters/claude-code/adapter.yaml`
- Codex adapter：`adapters/codex/adapter.yaml`
- Shared contract：`adapters/adapter-contract.md`

这确认了 role contracts 可以保持稳定，而 runtime mappings 可以变化。

## Personal Lightweight 检查

package 默认保持个人模式可理解：

- `rules/personal-lightweight.md` 定义 defaults 与 escalation triggers。
- `conversation-signals.md` 只定义六类 required signal。
- `rules/silent-events.md` 记录内部 events 何时保持静默。

user-facing path 不要求用户选择 adapters、worktree modes 或 package composition details。

## Knowledge Feedback 检查

本 run 产出：

- raw learning：`knowledge/raw/2026-05-16-personal-lightweight-signal-noise.md`
- inspect candidate：`knowledge/inspect/personal-lightweight-signal-noise.md`
- feedback demonstration：`validation/feedback-path.md`

feedback target 是 `rules/silent-events.md`，证明一个 learning item 可以改变 reusable workflow asset。

## Requirement 覆盖

| Requirement | Status | Evidence |
|---|---|---|
| Standard R&D workflow phases | pass | `package.yaml`, `phases.md` |
| Personal lightweight mode is default | pass | `package.yaml`, `rules/personal-lightweight.md`, `rules/silent-events.md` |
| Workflow package contract | pass | `package.yaml`, role files, protocols, templates, adapters |
| Runtime adapter support | pass | `adapters/adapter-contract.md`, `adapters/claude-code/adapter.yaml`, `adapters/codex/adapter.yaml` |
| Artifact-based handoff | pass | `protocols/artifact-handoff.md` |
| R&D quality gates | pass | `protocols/gates.md` |
| Two-fail rescue rule | pass | `protocols/two-fail-rescue.md` |
| Conversation signals | pass | `conversation-signals.md` |
| Knowledge feedback loop | pass | `templates/raw-learning.md`, `templates/inspect-candidate.md`, `knowledge/`, `validation/feedback-path.md` |
| Maturity levels constrain scope | pass | `package.yaml`, `phases.md`, design D8 |

## 结果

标准 R&D workflow package 已经作为 Phase 0 file-based package contract 通过验证。它还不会自动执行，这是本变更有意保留的边界。
