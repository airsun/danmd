# Exploration Bridge

## 定位

OpenSpec exploration 是正式 change 之前的规格探索层。它适合承载还没有稳定成 proposal/spec/tasks 的问题空间，例如：

- 从 0 探索一个产品对象
- 梳理用户画面、场景和边界
- 对比多个能力方向
- 生成可进入正式 OpenSpec change 的候选项

## Lifecycle

```text
conversation intent
  -> VIBE | SPEC EXPLORE
  -> openspec/explorations/<topic-id>/ L0 artifacts
  -> optional L1 artifacts
  -> change-candidates.md
  -> user selects candidate
  -> openspec/changes/<change-id>/
  -> VIBE | IMPLEMENTATION
  -> verify against OpenSpec
```

## 路径

每次对话推进记录在：

```text
.vibe/runs/<run-id>/
```

跨回合可复用探索资产记录在：

```text
openspec/explorations/<topic-id>/
```

推荐命名：

| 对象 | 命名 |
|---|---|
| `run-id` | `YYYY-MM-DD-short-topic` |
| `topic-id` | kebab-case topic，例如 `danmd-product-spec` |
| `change-id` | kebab-case capability change，例如 `define-danmd-core-experience` |

## L0 Artifacts

L0 是最小探索骨架，启动 exploration 时应创建或维护：

| Artifact | 作用 |
|---|---|
| `brief.md` | 探索目标、背景、边界、非目标、当前问题 |
| `scenarios.md` | 用户画面、行为路径、异常、验收观察 |
| `change-candidates.md` | 可进入正式 OpenSpec change 的候选集合 |

L0 的目标是让探索不散，并且能自然转成 change。

## L1 Artifacts

L1 按需晋升，不在所有探索开始时强制创建：

| Artifact | 触发条件 |
|---|---|
| `concepts.md` | 术语、对象模型或概念边界开始反复 |
| `decision-log.md` | 出现关键取舍、拒绝方案或不可逆选择 |
| `evidence.md` | 需要沉淀旧项目、代码、竞品、用户反馈或研究证据 |

## 与 `.vibe/runs` 的分工

`.vibe/runs/<run-id>/` 记录这次工作如何发生：

- task brief
- exploration report
- delivery summary
- raw learning

`openspec/explorations/<topic-id>/` 记录可持续演进的探索资产：

- brief
- scenarios
- concepts
- decisions
- evidence
- change candidates

两者必须互相引用，避免知识只留在对话历史里。

## 转正式 Change 的标准

当满足以下条件时，可以从 exploration 生成 OpenSpec change candidate：

- 至少有一个清晰用户场景。
- 可以说清 change 的目标和非目标。
- 有可验证的预期行为。
- 能拆出 capability 名称。
- 用户确认该方向值得推进。

正式 change 创建后，`openspec/changes/<change-id>/` 成为 source of truth；exploration 退为背景资产。
