# Workflow Package Distribution

distribution contract 定义 `rd-standard-workflow` 如何被安全安装到项目、如何更新、如何保留项目本地内容，以及如何合并 runtime policy。

这是 Phase 0 contract，不是生产 installer 或 updater。本目录不提供可执行脚本，不复制旧版 `dan-claude-workflow` 的 `init.sh`、`update.sh` 或 Claude-specific 分发结构。

## 它解决什么

旧版 `dan-claude-workflow` 已经验证了一组关键机制：

| 旧版机制 | 新版模型 |
|---|---|
| `.dist` | structured distribution manifest |
| `.claude-workflow-manifest` | install/update ledger |
| `DAN-CLAUDE-WORKFLOW` marker | `VIBE-MANAGED-SECTION` managed section |
| `PROJECT-CONTENT` | project/team/personal overlay |
| `.claude/settings.dist.json` union merge | runtime policy merge |
| update self-heal | self-heal protocol |

新版保留这些机制意图，但不绑定 `CLAUDE.md` 或 `.claude/`。Claude Code、Codex 和后续 runtime 都应通过同一套 distribution contract 接入。

## 阅读顺序

1. `manifest-contract.md`: package 如何声明 assets、target、ownership、update strategy 与 runtime 条件。
2. `install-update-model.md`: ledger、hash 判断、dry-run、conflict、backup 与删除策略。
3. `managed-sections.md`: package-owned 内容如何局部托管更新。
4. `overlays.md`: project、team、personal overlay 如何保留并合成 effective context。
5. `policy-merge.md`: runtime policy 如何安全合并。
6. `self-heal.md`: 标记或 ledger 异常时如何恢复。
7. `examples/rd-standard-workflow.manifest.yaml`: Phase 0 示例 manifest。

## 默认体感

distribution model 可以很完整，但用户默认看到的应该是简洁 summary：

```text
Package update: rd-standard-workflow 0.1.0 -> 0.1.1
Assets: 12 unchanged, 3 updated, 1 policy merge pending approval
Blocking: none
```

复杂判断进入 dry-run report、conflict report 或 self-heal preview，不应污染普通个人工作流。

## Phase 0 边界

Phase 0 只落地 contract 与示例：

- 定义 manifest 与 ledger 结构。
- 定义 managed section、overlay、policy merge 与 self-heal 的行为。
- 提供 `rd-standard-workflow` 示例 manifest。

Phase 0 不做：

- production installer
- production updater
- runner
- Windows entrypoints
- release governance
- 对旧版脚本的直接迁移
