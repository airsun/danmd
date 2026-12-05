# rd-standard-workflow

`rd-standard-workflow` 是 `dan-next-workflow` 的 Phase 0 标准 R&D workflow package。

它将已经验证过的 `dan-claude-workflow` 串行流水线，升级为 runtime-agnostic、artifact-based 的 package：可以支持 Claude Code、Codex 与后续 execution harness，同时不让个人工作体感变重。

## 它是什么

这个 package 定义：

- 从 task intake 到 delivery learning 的典型 R&D phase flow
- 不绑定具体 runtime 的 role contracts
- spec、design、review、verification 四类 quality gates
- 针对重复无效修复的 two-fail rescue rule
- 支持跨 runtime 恢复的 artifact handoff rules
- Claude Code 与 Codex adapter metadata
- workflow package distribution contract
- `vibe init` personal-local 初始化入口与 runbook
- conversation-first OpenSpec exploration bridge
- optional design assistant skill bridge
- 用于用户方位感的稀疏 conversation signals
- raw 与 inspect knowledge feedback templates

## 它不是什么

这个 package 暂不提供：

- production execution harness
- swarm 或 long-running autonomous execution
- Design Center、QA Center、Security Center 等 capability centers
- 默认强制启用的设计助手阶段
- automated canon knowledge promotion
- OpenSpec 的替代品

## 阅读顺序

建议从这里开始：

1. `package.yaml`：package contract。
2. `phases.md`：workflow 顺序与 handoff artifacts。
3. `rules/personal-lightweight.md`：默认个人使用姿态。
4. `roles/`：runtime-agnostic role contracts。
5. `protocols/`：gates、rescue、artifact handoff。
6. `adapters/`：Claude Code 与 Codex runtime mapping。
7. `distribution/`：package install/update、overlay、managed section 与 policy merge contract。
8. `personal-local/`：个人本地项目初始化、runtime entry 与 runbook；用户入口是 `bin/vibe init`。
9. `openspec-bridge/`：对话意图如何触发 OpenSpec exploration，并桥接回 Vibe implementation flow。
10. `design-assistant/`：如何把设计助手作为可选子智能体/技能接入 solution-design。
11. `conversation-signals.md`：用户可见的 signal surface。
12. `validation/manual-run-report.md`：Phase 0 验证结果。

## 默认流程

```text
intake
  -> spec
  -> solution-design
  -> implementation-plan
  -> implement
  -> review
  -> test-plan
  -> test-exec
  -> verify
  -> delivery-summary
  -> learning
```

旧版 `designer` role 在这里被明确重构为 `solution-designer`。在这个 package 中，design 指技术方案、边界、取舍、data/interface shape 与 implementation handoff，不局限于视觉设计。

## OpenSpec Bridge

当用户在对话中表达“从 0 探索产品 spec”之类意图时，workflow 可以进入 OpenSpec exploration：

```text
conversation intent
  -> openspec/explorations/<topic-id>/
  -> change-candidates.md
  -> openspec/changes/<change-id>/
  -> Vibe implementation / review / test / verify
```

OpenSpec exploration 不是正式 change contract。它先用 L0 artifacts 承载探索：`brief.md`、`scenarios.md`、`change-candidates.md`；复杂度上升时再按需创建 `concepts.md`、`decision-log.md`、`evidence.md`。

## Design Assistant Bridge

当任务存在明确的视觉、交互、品牌、原型、deck 或 design critique 不确定性时，workflow 可以提议启用设计助手：

```text
spec accepted
  -> solution-design
  -> optional design assist
  -> design-assist-brief.md
  -> design-assist-result.md
  -> design.md absorbs accepted decisions
```

设计助手是可选 specialty skill / sub-agent，不是 Design Center。它不能替代 `solution-designer`，也不能绕过 design-gate。下游 implementation、review、test 与 verify 仍以 accepted `design.md` 为 source of truth。

Open Design 可作为参考能力来源：prototype skill、deck skill、template skill、design-system skill、critique、DESIGN.md 与 artifact-first preview。但本 package 不要求 Open Design 产品或 daemon 可运行。

## Personal Lightweight 默认路径

personal-lightweight 是默认路径。

正常任务使用一条主执行路径、稀疏 conversation signals 与 artifact-based handoff。dual-runtime review、parallel worktrees 与 long-running unattended execution 都是显式 escalation。

核心判断：

> 如果用户无法据此行动，且它不能提升信任感，就不要把它放到 conversation surface。

## Runtime Adapter 边界

roles 不要求具体 runtime。

adapters 将 role 映射到具体环境：

- `adapters/claude-code/adapter.yaml`
- `adapters/codex/adapter.yaml`

下游 phase 消费规范化 artifacts，不消费隐藏 chat context，也不依赖 runtime-specific terminal output。

## 知识反馈

最小反馈路径：

```text
raw-learning
  -> inspect candidate
  -> proposed asset change
  -> human canon decision
```

Phase 0 已通过 `knowledge/` 下的 personal-lightweight signal-noise learning 演示这条路径。

## 归档准备度

OpenSpec change 归档后，这个 package 可以作为 Phase 0 file-based workflow package contract 保留。

预期后续 change：

- 基于 `personal-local/` 继续打磨 runner 体验
- 迁移 `dan-claude-workflow` 中有价值的资产
- 构建最小 runner 或 manual execution guide
- 在独立真实项目任务上再跑一次 workflow
