# Exploration Templates

模板文件使用 `exploration-*.md` 命名，避免和最终产物混淆。复制到具体 exploration 时，应写入 `openspec/explorations/<topic-id>/` 下的目标 artifact 名称。

## L0

| Template | Target Artifact | Responsibility |
|---|---|---|
| `exploration-brief.md` | `brief.md` | 探索目标、对象、边界、问题和成熟度 |
| `exploration-scenarios.md` | `scenarios.md` | 第一用户画面、主路径、边界情况和验收观察 |
| `exploration-change-candidates.md` | `change-candidates.md` | 可进入正式 OpenSpec change 的候选集合 |

## L1

| Template | Target Artifact | Promotion Trigger |
|---|---|---|
| `exploration-concepts.md` | `concepts.md` | 术语、对象模型或概念边界开始反复 |
| `exploration-decision-log.md` | `decision-log.md` | 出现关键取舍、拒绝方案或不可逆选择 |
| `exploration-evidence.md` | `evidence.md` | 需要沉淀旧项目、代码、竞品、用户反馈或研究证据 |
