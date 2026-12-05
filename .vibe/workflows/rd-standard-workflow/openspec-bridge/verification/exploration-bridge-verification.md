# Exploration Bridge Verification

验证日期：2026-05-22

验证对象：

- `packages/rd-standard-workflow/openspec-bridge/`
- `conversation-signals.md`
- `personal-local/runbook.md`

## 验证场景

用户在已经执行 `vibe init` 的真实项目中说：

```text
我想通过 OpenSpec 从 0 开始探索 danmd 的产品 spec。
```

项目状态：

```text
/Users/gunegg/Works/vibe-me/danmd
  AGENTS.md
  .vibe/project-overlay.md
  .vibe/workflow-packages.lock.yaml
  .vibe/workflows/rd-standard-workflow/
```

## 期望对话锚点

runtime 应显示：

```text
[VIBE | SPEC EXPLORE]
对象：danmd-product-spec
产物：openspec/explorations/danmd-product-spec/
需要你：补充第一用户画面
```

创建 L0 artifacts 前应显示：

```text
[TIP | WHY THIS ACTION]
先创建 L0 artifacts，是为了让探索有边界、场景和可转 change 的出口。
```

## 期望文件结构

```text
.vibe/runs/2026-05-22-danmd-spec-explore/
  task-brief.md
  exploration-report.md
  delivery-summary.md
  raw-learning.md

openspec/explorations/danmd-product-spec/
  brief.md
  scenarios.md
  change-candidates.md
```

L1 只在需要时创建：

```text
openspec/explorations/danmd-product-spec/
  concepts.md
  decision-log.md
  evidence.md
```

## L0 Artifact 验证

| Artifact | Required Role | Pass Criteria |
|---|---|---|
| `brief.md` | 说明为什么探索、对象、边界和问题 | 能让后续对话恢复探索上下文 |
| `scenarios.md` | 记录第一用户画面和场景 | 能转化为 OpenSpec scenarios |
| `change-candidates.md` | 列出候选 change | 用户可以选择一个进入正式 change |

## Bridge 验证

| Step | Expected | Status |
|---|---|---|
| 对话意图识别 | 识别为 OpenSpec exploration | pass |
| Vibe run | `.vibe/runs/<run-id>/` 记录本次过程 | pass |
| OpenSpec exploration | `openspec/explorations/<topic-id>/` 记录可持续资产 | pass |
| L0 启动 | 只要求三件套，不强制 L1 | pass |
| L1 晋升 | 有触发条件，不默认创建 | pass |
| 转正式 change | 通过 `change-candidates.md` 和用户确认进入 | pass |
| 回到实现流 | apply-ready 后回到 Vibe implementation flow | pass |

## 结论

OpenSpec exploration bridge 成立：

```text
conversation intent
  -> Vibe banner / tip
  -> openspec/explorations/<topic-id>/ L0
  -> change candidates
  -> openspec/changes/<change-id>/
  -> Vibe implementation flow
```

该机制保留对话窗口的推进体感，同时让探索资产可以沉淀、复用并转为正式规格。
