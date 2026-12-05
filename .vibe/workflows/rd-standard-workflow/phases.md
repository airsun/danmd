# 标准 R&D Workflow Phases

这个 workflow 是旧版 `dan-claude-workflow` 固定串行流水线的扎实升级版：保留可交付的阶段形状，同时用显式 artifacts 替代 runtime-specific handoff。

## Phase 顺序

| # | Phase | Primary Role | Required Output | Gate |
|---|---|---|---|
| 1 | intake | spec-writer | `task-brief.md` | none |
| 2 | spec | spec-writer | `spec.md` | spec-gate |
| 3 | solution-design | solution-designer | `design.md` | design-gate |
| 4 | implementation-plan | implementer | `implementation-plan.md` | none |
| 5 | implement | implementer | `implementation-report.md` | none |
| 6 | review | reviewer | `review-report.md` | review-gate |
| 7 | test-plan | test-planner | `test-plan.md` | none |
| 8 | test-exec | test-runner | `test-report.md` | none |
| 9 | verify | verifier | `verification-report.md` | verify-gate |
| 10 | delivery-summary | verifier | `delivery-summary.md` | none |
| 11 | learning | verifier | `raw-learning.md` | none |

## Handoff 规则

每个 phase 只消费前序 accepted artifacts 与当前 repository state。隐藏 chat context 可以辅助当前对话，但不是合法 handoff dependency。

## Escalation 触发点

personal-lightweight 是默认路径。只有当任务风险或失败模式证明有必要时才升级。

| Escalation | Trigger |
|---|---|
| dual-runtime-review | 高风险变更、安全敏感代码、review findings 模糊 |
| parallel-worktrees | 存在多个有意义取舍的实现方向 |
| long-running-unattended-execution | 大但有边界、gate 清晰、歧义低的任务 |
| rescue | 同一 issue 或 gate failure 两次 repair attempts 后仍未解决 |

## 成熟度边界

Phase 0 目标是 file-based package assets 与 adapter metadata。production harness、swarm execution 与 automatic canon promotion 明确不属于第一轮实现范围。
