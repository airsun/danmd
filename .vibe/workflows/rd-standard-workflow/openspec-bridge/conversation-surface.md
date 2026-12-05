# Conversation Surface

对话窗口是 Vibe workflow 的主产品界面。阶段 banner 和 action tip 是用户跟随工作流的锚点，不是噪声。

## Signal 类型

### Stage Banner

用于阶段切换、用户决策点和重要里程碑。

```text
[VIBE | SPEC EXPLORE]
对象：danmd
产物：openspec/explorations/danmd-product-spec/
需要你：补充第一用户画面
```

```text
[OPENSPEC | CHANGE CANDIDATES READY]
探索：danmd-product-spec
候选：3
需要你：选择一个方向进入正式 change
```

### Action Tip

用于关键动作前，说明“为什么此刻做这件事”。

```text
[TIP | WHY THIS ACTION]
先创建 L0 artifacts，是为了让探索有边界、场景和可转 change 的出口。
```

tip 不解释命令 flag，不重复描述命令本身。

## 必须显示 Banner 的时机

- spec exploration started
- L0 artifacts ready
- L1 artifact promoted
- change candidates ready
- OpenSpec change started
- OpenSpec change apply-ready
- Vibe implementation started
- gate blocked
- verification passed
- archive ready

## 必须显示 Tip 的时机

- 真实项目写入前 dry-run
- 创建 exploration L0 artifacts
- 从 exploration 转正式 change
- 进入 implementation 前确认 source of truth
- verify 前说明回验依据

## 默认静默的动作

- routine file reads
- routine text search
- adapter selection
- internal prompt construction
- 模板展开
- 非阻塞 gate pass

这些动作应记录在 artifacts 中，不必全部浮到对话表层。

## Anchor Discipline

好的 signal 应回答：

- 现在在哪个 workflow 层？
- 当前阶段产物是什么？
- 用户是否需要做决定？
- 下一步会发生什么？

如果一个 signal 不能改善用户方位感、决策状态或信任感，就写进 artifact，不放到对话表层。
