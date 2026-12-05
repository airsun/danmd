# OpenSpec Bridge

OpenSpec bridge 定义 Vibe workflow 如何在对话窗口中触发、承载和收敛规格探索。

它的基本判断：

```text
Vibe = 外层工作流主控，负责对话、调度、实现闭环和证据留痕
OpenSpec = 规格资产层，负责 exploration、change contract 和归档演进
```

用户不需要先记命令。典型入口是一句对话意图：

```text
我想从 0 探索 danmd 的产品 spec。
```

runtime 应识别为 spec exploration，并使用本目录的 bridge contract 创建或更新：

```text
.vibe/runs/<run-id>/
openspec/explorations/<topic-id>/
```

## 阅读顺序

1. `exploration-bridge.md`：探索 lifecycle、L0/L1 artifacts、`.vibe/runs` 与 `openspec/explorations` 分工。
2. `conversation-surface.md`：阶段 banner、action tip 与 anchor discipline。
3. `templates/README.md`：模板文件与目标 artifact 的映射。
4. `templates/`：L0/L1 exploration artifact 模板。
5. `verification/`：bridge 可用性验证记录。

## 不是 Runner

本目录不实现 runner，也不封装 OpenSpec CLI。它定义的是 conversation-first 的规格探索 contract。

命令行可以作为底层能力存在，但主体验是：

```text
用户表达意图
  -> Vibe 给出阶段锚点
  -> OpenSpec Explore 沉淀探索资产
  -> 成熟后生成 OpenSpec Change candidates
  -> Vibe 接回 implementation / review / test / verify
```
