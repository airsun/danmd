# Personal Local Runbook

这个 runbook 用于没有 production runner 的 M1 阶段。Claude Code 或 Codex 读取它后，用 artifacts 手动推进一轮 personal-lightweight 研发流程。

## 使用方式

开发者在本地项目中发起任务：

```text
请按 .vibe/workflows/rd-standard-workflow/personal-local/runbook.md 接管当前任务。
任务是：...
```

runtime 必须先读取：

- `.vibe/project-overlay.md`
- `.vibe/workflows/rd-standard-workflow/package.yaml`
- `.vibe/workflows/rd-standard-workflow/phases.md`
- `.vibe/workflows/rd-standard-workflow/protocols/gates.md`
- `.vibe/workflows/rd-standard-workflow/openspec-bridge/README.md`
- `.vibe/workflows/rd-standard-workflow/design-assistant/README.md`
- 当前任务相关代码和文档

## Artifact 目录

M1 默认使用：

```text
.vibe/runs/<run-id>/
  task-brief.md
  spec.md
  design.md
  implementation-plan.md
  implementation-report.md
  review-report.md
  test-plan.md
  test-report.md
  verification-report.md
  delivery-summary.md
  raw-learning.md
```

`run-id` 建议为 `YYYY-MM-DD-short-topic`。

## OpenSpec Exploration 入口

当用户在对话里表达从 0 探索 spec 的意图，例如：

```text
我想基于当前项目从 0 探索产品 spec。
```

runtime 应进入 OpenSpec exploration，而不是直接进入 implementation。

默认创建或维护：

```text
.vibe/runs/<run-id>/
openspec/explorations/<topic-id>/
  brief.md
  scenarios.md
  change-candidates.md
```

如果探索中出现术语反复、关键取舍或大量证据，再按需创建：

```text
openspec/explorations/<topic-id>/
  concepts.md
  decision-log.md
  evidence.md
```

对话中必须显示阶段锚点：

```text
[VIBE | SPEC EXPLORE]
对象：<topic-id>
产物：openspec/explorations/<topic-id>/
需要你：补充第一用户画面
```

探索成熟后，在 `change-candidates.md` 中列出候选 change。用户确认某个方向后，才进入 `openspec/changes/<change-id>/` 的 proposal/spec/design/tasks。

正式 change apply-ready 后，回到 Vibe implementation flow；implementation、review、test、verify 均以 OpenSpec change 为 source of truth。

## Design Assistant 入口

当任务存在明确的 UI flow、页面结构、视觉层级、品牌语言、可视原型、deck 或 design critique 不确定性时，runtime 可以提议启用设计助手。

对话中必须保持轻量：

```text
[VIBE | DESIGN ASSIST]
原因：这个任务有界面/体验不确定性。
产物：design-assist-brief.md -> design-assist-result.md
需要你：选择本地继续，或先让设计助手出可视参考。
```

如果用户选择启用，默认创建：

```text
.vibe/runs/<run-id>/
  design-assist-brief.md
  design-assist-result.md
```

设计助手结果不能直接进入 implementation。`solution-designer` 必须先评估 `design-assist-result.md`，将采纳的设计决策、实现提示和未确认点写入或引用到 `design.md`。下游 implementation、review、test 与 verify 仍以 accepted `design.md` 为 source of truth。

Open Design 可作为设计助手能力参考，但本地 workflow 不要求 Open Design 产品或 daemon 可运行。

## Phase Flow

| Phase | 主要动作 | Expected Artifact | Gate |
|---|---|---|---|
| intake | 将自然语言任务整理为任务边界 | `task-brief.md` | none |
| spec | 写出需求、边界、验收标准 | `spec.md` | spec-gate |
| solution-design | 设计技术方案、数据/API shape、取舍 | `design.md` | design-gate |
| implementation-plan | 拆实现步骤 | `implementation-plan.md` | none |
| implement | 修改代码或说明无需代码 | `implementation-report.md` | none |
| review | 对照 spec/design 检查实现 | `review-report.md` | review-gate |
| test-plan | 定义测试策略和命令 | `test-plan.md` | none |
| test-exec | 执行测试并记录结果 | `test-report.md` | none |
| verify | 逐条回验 requirements | `verification-report.md` | verify-gate |
| delivery-summary | 总结交付内容和残余风险 | `delivery-summary.md` | none |
| learning | 提炼可复用学习 | `raw-learning.md` | none |

## Gate 行为

- spec 模糊时，不进入 implementation。
- design 无法支撑 handoff 时，不进入 implementation。
- review 有未解决 P0/P1 finding 时，不进入 delivery。
- verify 找不到 requirement evidence 时，不完成任务。
- 同一问题两次 repair 失败后，触发 two-fail rescue，先重新规划。

## Claude Code 用户

Claude Code 可以承担 coordination、spec、solution-design、test-plan、delivery-summary 与 learning。涉及代码实现、review 或 test execution 时，可继续由 Claude Code 执行，也可以显式交给 Codex；M1 不强制多 runtime。

关键要求：

- 不依赖隐藏 chat context 作为唯一 handoff。
- 每个 phase 结束时写入 artifact。
- 对用户只显示有意义的 conversation signal。

## Codex 用户

Codex 可以从 `AGENTS.md` managed section 进入同一套流程。它更适合 implementation、review、test-exec 与 verify，但 M1 允许 Codex 按 runbook 完整跑一轮本地任务。

关键要求：

- 保留用户已有改动。
- 修改代码前读取 accepted artifacts。
- 测试结果必须进入 `test-report.md`。

## 完成标准

一次 personal-local run 完成时必须至少有：

- accepted `spec.md`
- accepted `design.md` 或明确说明无需设计
- implementation evidence
- review result
- test evidence 或无法测试原因
- verification result
- delivery summary
- raw learning
