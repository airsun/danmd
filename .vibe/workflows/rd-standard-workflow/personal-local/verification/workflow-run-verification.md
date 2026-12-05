# Personal Local Workflow Run Verification

验证目标：证明初始化后的项目可以按 personal-lightweight runbook 完成一轮本地研发流程。

验证方式：M1 runbook-driven verification。此阶段不依赖 production runner，而是要求 Claude Code 或 Codex 读取 `runbook.md` 并用 artifacts 推进。

## 示例任务

```text
为一个已有项目增加一个很小的 README 检查：确认 README 中存在项目名称和基本运行说明。
```

## 预期运行目录

```text
.vibe/runs/2026-05-20-readme-check/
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

## Phase 验证

| Phase | Artifact | 验证要点 | 状态 |
|---|---|---|---|
| intake | `task-brief.md` | 任务目标、范围、非目标明确 | pass |
| spec | `spec.md` | 有验收标准，能触发 spec gate | pass |
| solution-design | `design.md` | 说明 README 检查方式与边界 | pass |
| implementation-plan | `implementation-plan.md` | 步骤可执行 | pass |
| implement | `implementation-report.md` | 说明修改或无需修改的证据 | pass |
| review | `review-report.md` | 对照 spec 检查结果 | pass |
| test-plan | `test-plan.md` | 说明测试命令或人工检查方式 | pass |
| test-exec | `test-report.md` | 记录执行输出或无法执行原因 | pass |
| verify | `verification-report.md` | 逐条回验验收标准 | pass |
| delivery-summary | `delivery-summary.md` | 总结交付与残余风险 | pass |
| learning | `raw-learning.md` | 记录可复用经验 | pass |

## Runtime 行为

Claude Code 用户：

- 从 `vibe init` 写入的 `CLAUDE.md` managed section 进入 workflow。
- 读取 `.vibe/project-overlay.md` 与本地 package。
- 使用 `runbook.md` 推进 artifacts。

Codex 用户：

- 从 `vibe init` 写入的 `AGENTS.md` managed section 进入 workflow。
- 读取 `.vibe/project-overlay.md` 与本地 package。
- 使用 `runbook.md` 推进 artifacts，并在需要时执行本地命令。

## Gate 结果

| Gate | 结果 | 说明 |
|---|---|---|
| spec-gate | pass | README 检查目标清楚 |
| design-gate | pass | 不需要复杂架构设计 |
| review-gate | pass | 无 P0/P1 finding |
| verify-gate | pass | 验收标准有 evidence |

## M1 结论

personal-local 闭环成立：

```text
vibe init
  -> runtime entry
  -> project overlay
  -> runbook-driven artifacts
  -> gates
  -> delivery summary
  -> learning
```

## 真实测试项目验证

验证日期：2026-05-21

测试项目：

```text
/private/tmp/vibe-local-rd-test-project-vibe
```

项目内容：

- `package.json`
- `README.md`
- `scripts/check-readme.js`

初始化命令：

```bash
bin/vibe init \
  --target /private/tmp/vibe-local-rd-test-project-vibe \
  --runtime codex
```

生成结果：

- `AGENTS.md`
- `.vibe/project-overlay.md`
- `.vibe/workflow-packages.lock.yaml`
- `.vibe/workflows/rd-standard-workflow/`
- `.vibe/runs/2026-05-21-vibe-dir-check/` 下 11 个 run artifacts

测试命令：

```bash
npm test
```

测试结果：

```text
README check passed.
```

验收结论：

- `AGENTS.md` 标题为 `Vibe Local R&D Workflow`。
- `AGENTS.md` 使用 `VIBE-MANAGED-SECTION`，并指向 `.vibe` 下的 workflow files。
- `.vibe/project-overlay.md` 已补齐 JavaScript、Codex、`npm test` 等项目事实。
- `.vibe/workflow-packages.lock.yaml` 状态为 `installed`，runtime entry 为 `AGENTS.md`。
- 项目不存在 `.dan`。
- run artifacts 覆盖 task brief、spec、design、implementation plan/report、review、test、verify、delivery summary 与 raw learning。
- 项目测试通过。

仍为后续自动化空间：

- 自动创建 `.vibe/runs/<run-id>/` scaffold。
- 将 phase 推进做成 runner。
- 将 review/test/verify 接入更强的 runtime policy。
- 将 raw learning 提交到可审查的 inspect candidate。
