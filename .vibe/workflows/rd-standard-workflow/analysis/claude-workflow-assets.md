# dan-claude-workflow 旧版资产分析

本文分析 `/Users/gunegg/Works/vibe-me/dan-claude-workflow` 对 `dan-next-workflow` 的可迁移价值。

边界：

- 本文只给迁移建议，不执行实际迁移。
- 不修改旧版仓库。
- 不原样复制旧版 `CLAUDE.md`、`agents/*.md`、`.claude/commands`、`.claude/skills`、`init.sh` 或 `update.sh`。
- 目标不是“把旧版搬进来”，而是判断旧版资产应该如何被新版吸收、重构、延后或放弃。

## 总结判断

旧版 `dan-claude-workflow` 的资产可以分成三层：

| 层次 | 旧版代表资产 | 新版状态 | 判断 |
|---|---|---|---|
| 研发流程认知 | `README.md`, `CLAUDE.md`, `agents/*.md` | 已由 `rd-standard-workflow` 大部分吸收 | 做差异审计，不原样迁移 |
| 分发更新机制 | `.dist`, `init.sh`, `update.sh`, manifest, `PROJECT-CONTENT`, settings merge, self-heal | 尚未落地 | P0 重构迁移 |
| 模板治理机制 | OpenSpec specs, `VERSION`, `bump.sh`, `hooks/pre-commit`, Windows wrappers, `docs/cli-setup.md` | 部分可参考 | 分批迁移或延后 |

最关键的结论：

1. 新版已经包含旧版的“研发流水线认知”，但还没有包含旧版的“可分发、可更新、可保留项目内容”的产品化机制。
2. 旧版 Claude Code 文件结构不应成为新版主结构，只应降级为 `claude-code` runtime adapter 的参考。
3. 旧版最硬的可迁移资产不是 `agents/*.md`，而是 `.dist + init/update + manifest + PROJECT-CONTENT + settings merge + self-heal`。
4. 旧版 OpenSpec specs 是高价值需求资产，应优先参考它们表达的机制意图，而不是直接照搬 shell 代码。

## 新版如何包含旧版

```text
dan-claude-workflow
  |
  |-- 研发流水线认知
  |     -> 已吸收为 rd-standard-workflow phases / roles / gates
  |
  |-- Claude Code 主控面
  |     -> 降级为 claude-code runtime adapter 参考
  |
  |-- Codex / Gemini CLI 调用经验
  |     -> 抽象为 runtime adapter setup 与 invocation hints
  |
  |-- 分发更新机制
  |     -> 待升级为 workflow package distribution model
  |
  |-- 项目本地内容保留
  |     -> 待升级为 project / personal / team overlay 机制
  |
  |-- 版本治理与跨平台入口
        -> 待 package 边界明确后分批迁移
```

因此，“包含旧版”不是把旧版目录复制进来，而是：

- 保留旧版已经验证的 phase shape。
- 将旧版角色提示词升级为 runtime-agnostic role contracts。
- 将旧版 Claude 绑定降级为 adapter。
- 将旧版分发更新机制升级为中立 package 能力。
- 将旧版历史 specs 作为机制设计依据。

## 迁移动作定义

| 动作 | 含义 |
|---|---|
| `已吸收` | 新版已有等价或更高层结构，只需记录映射关系 |
| `重构迁移` | 保留旧版机制意图，以新版结构重新实现 |
| `差异审计` | 新版已有相似资产，需要比较差异后再决定补齐 |
| `延后迁移` | 有价值，但依赖 runner、package release model 或 adapter model 先明确 |
| `不迁移` | 绑定过强、价值不足、已被替代，或会污染新版抽象 |

## 资产迁移矩阵

| 类别 | 旧版资产范围 | 旧版职责 | 新版目标结构 | 动作 | 优先级 | 依赖 | 风险 / 不迁移理由 |
|---|---|---|---|---|---|---|---|
| 研发流程认知 | `README.md`, `CLAUDE.md` | 定义自然语言需求到 spec/design/code/review/test/verify 的串行流水线 | `packages/rd-standard-workflow/phases.md`, `package.yaml` | `已吸收` | P0 | 已完成的 `rd-standard-workflow` | 不应再把旧版 Claude 主控文档作为新版根控制面 |
| 角色提示词 | `agents/spec-writer.md`, `designer.md`, `coder.md`, `reviewer.md`, `test-strategist.md`, `test-executor.md`, `verifier.md` | 定义每个阶段的职责、输入、输出、质量标准和 CLI 调用方式 | `packages/rd-standard-workflow/roles/` 与 `adapters/*` | `差异审计` | P1 | runtime adapter contract | 旧版角色混合了 role contract 与 runtime invocation，原样迁移会破坏 runtime-agnostic 边界 |
| Designer 角色 | `agents/designer.md`, `CLAUDE.md` 中 Designer 阶段 | 使用 Gemini CLI 产出交互设计 | `roles/solution-designer.md` | `已吸收` | P0 | 无 | 新版已将 designer 重构为 solution-designer，不应回退成视觉或 Gemini 绑定 |
| 对话入口与阶段信号 | `CLAUDE.md` 的阶段 banner、转换提示、命令 tip banner | 给用户工作流方位感，并解释辅助命令意图 | `conversation-signals.md`, `rules/personal-lightweight.md` | `重构迁移` | P1 | conversation surface 规则 | 旧版信号密度较高，新版需要保留锚点价值但避免个人流被噪声打断 |
| OpenSpec 命令入口 | `.claude/commands/opsx/*.md` | 在 Claude Code 中暴露 `/opsx:new/apply/verify/archive` 等入口 | 新版 `.agents/.claude/.codex` source-command 与 skills | `差异审计` | P2 | 当前命令体系稳定 | 新版已有同类入口，重复搬迁会制造双轨维护 |
| OpenSpec 技能 | `.claude/skills/openspec-*` | 实现 new/continue/ff/apply/verify/archive/sync/onboard 等工作流动作 | 新版 `.agents/skills` 与 `.codex/skills` | `差异审计` | P2 | 技能目录规范稳定 | 需要比较行为差异，不需要把旧版 Claude 专属技能再次复制 |
| 分发清单 | `.dist` | 声明哪些文件分发给下游项目，排除模板维护文件 | future `workflow package distribution manifest` | `重构迁移` | P0 | package distribution model | 这是产品边界，不是普通文件列表；需扩展到多 runtime 与多 package |
| 初始化安装 | `init.sh`, `init.cmd` | create/inject 项目，复制分发资产，嵌入已有 `CLAUDE.md`，生成 manifest | future installer / package install protocol | `重构迁移` | P0 | distribution manifest, overlay model | 原 shell 实现绑定 Claude 文件名与 `.claude` 目录，不能直接成为新版安装器 |
| 安全更新 | `update.sh`, `update.cmd` | 根据 manifest hash 三向判断更新、保留用户内容、处理冲突、支持 dry-run | future updater / managed-section engine | `重构迁移` | P0 | distribution manifest, managed section model | 旧版逻辑价值高，但需要从 `CLAUDE.md` 特例升级为通用 managed section |
| 项目本地覆盖 | `PROJECT-CONTENT`, `DAN-CLAUDE-WORKFLOW` markers | 将项目本地内容嵌入模板结构，并在更新时保留 | project/personal/team overlay model | `重构迁移` | P0 | package distribution model | 新版需要更通用命名；不要把 `PROJECT-CONTENT` 固定为唯一 overlay 形态 |
| 模板专属内容剥离 | `TEMPLATE-ONLY` markers, `conditional-section` spec | 模板仓库可包含维护者规则，分发时剥离 | package authoring / distribution policy | `重构迁移` | P1 | distribution manifest | 有价值，但要从 `CLAUDE.md` 特例变成 package asset policy |
| 配置合并 | `.claude/settings.dist.json`, settings merge logic | 将模板权限 union merge 到下游 settings，避免覆盖用户配置 | policy merge for runtime adapter settings | `重构迁移` | P0 | runtime adapter setup, distribution model | 旧版只处理 Claude settings，新版要抽象到 runtime policy merge |
| Self-heal | `claude-md-self-heal` spec, `update.sh` self-heal | 标记缺失时诊断、预览、备份、重建结构 | managed-section self-heal protocol | `重构迁移` | P1 | managed section model | 必须保留“可恢复”思想，但对话提示要克制，避免干扰轻量工作流 |
| Runtime setup | `docs/cli-setup.md` | Codex/Gemini 安装、认证、冒烟测试、模拟流水线调用、Windows 说明 | `adapters/claude-code/setup.md`, `adapters/codex/setup.md`, optional provider docs | `重构迁移` | P1 | adapter contract | 旧文档中的模型名、命令和 Gemini 默认绑定需要重新审查 |
| 版本治理 | `VERSION`, `CHANGELOG.md`, `bump.sh`, `hooks/pre-commit`, `.version-exempt` | 分发资产变更必须 bump version，自动生成 changelog 条目 | package release governance | `延后迁移` | P1/P2 | package distribution 边界 | 在 package 边界不清楚前迁移会导致治理对象不清 |
| 跨平台入口 | `init.cmd`, `update.cmd`, `bump.cmd`, `scripts/run-bash.cmd`, `scripts/compat/shasum` | Windows 通过 WSL 或 Git Bash 运行 shell 脚本 | platform entrypoints for installer/updater | `延后迁移` | P2 | 新版 installer/updater 稳定 | 先迁移会把旧版 shell 形态固化；应等 runner/installer 确定 |
| 空目录初始化 | `.gitkeep-dirs` | 创建 `docs/specs`, `docs/designs`, `tests`, `src`, `openspec/*` 等项目骨架 | package scaffold policy | `重构迁移` | P1 | distribution manifest | 目录名和产物位置需与新版 artifact handoff 重新对齐 |
| 历史 OpenSpec specs | `openspec/specs/*` | 记录旧版分发、标记段、settings merge、version guard、self-hosting 等机制需求 | 后续 specs 的需求来源 | `差异审计` | P0 | 无 | specs 不是最终答案，但比 shell 更稳定，应该先从这里提炼能力 |
| 历史 archived changes | `openspec/changes/archive/*` | 保存旧版机制形成过程 | 设计背景参考 | `差异审计` | P2 | 需要具体问题时再读 | 不必整体迁移，只在追溯决策时参考 |
| 本地 Claude settings | `.claude/settings.local.json` | 模板仓库本地配置 | 不进入新版 package | `不迁移` | P2 | 无 | local 文件不应作为可复用资产 |
| 杂项系统文件 | `.DS_Store`, `.git/*` | 本地系统或 Git 内部状态 | 不进入新版 package | `不迁移` | P2 | 无 | 与 workflow 能力无关 |

## 角色映射细化

| 旧版角色 | 旧版 runtime | 新版角色 | 状态 | 建议 |
|---|---|---|---|---|
| `spec-writer` | Claude 主 agent | `spec-writer` | 已吸收 | 对比旧版 OpenSpec 输出质量标准，必要时补到 role contract |
| `designer` | Gemini CLI | `solution-designer` | 已重构 | 保留“从 spec 到 design handoff”的意图，不保留 Gemini 默认绑定 |
| `coder` | Codex CLI | `implementer` | 已吸收 | 将 CLI 调用样式迁到 Codex adapter，不放进 role |
| `reviewer` | Codex CLI | `reviewer` | 已吸收 | 对比旧版安全性、性能隐患、spec 一致性检查项 |
| `test-strategist` | Claude 主 agent | `test-planner` | 已吸收 | 名称已调整，重点补齐测试策略输出结构 |
| `test-executor` | Codex CLI | `test-runner` | 已吸收 | 将测试执行命令与环境要求放到 adapter/setup |
| `verifier` | Codex CLI | `verifier` | 已吸收 | 保留“只验证有没有做到，不做代码质量评审”的职责边界 |

## 历史 specs 到新版机制的映射

| 旧版 spec | 机制意图 | 新版方向 | 优先级 |
|---|---|---|---|
| `dist-manifest` | 分发范围、settings.dist 分发映射 | `workflow-package-distribution` | P0 |
| `project-content-embed` | 项目内容插入、hash 排除用户内容、更新时保留 | `project-overlay` / `managed-section` | P0 |
| `marked-section-inject` | 标记段注入与精确更新 | `managed-section` | P0 |
| `claude-md-self-heal` | 标记缺失后的诊断、预览、备份、重建 | `managed-section-self-heal` | P1 |
| `settings-merge` | 权限配置 union merge，保护用户配置 | `runtime-policy-merge` | P0 |
| `conditional-section` | 模板维护内容分发时剥离 | `package-authoring-policy` | P1 |
| `customization-guide` | 两仓库模型与两条定制路径 | `package-customization-guide` | P1 |
| `version-guard` | 产品文件变更要求 version bump | `package-release-governance` | P1/P2 |
| `version-bump-tool` | 自动 bump VERSION 与 CHANGELOG | `package-release-governance` | P1/P2 |
| `self-hosting` | 模板仓库自身也使用工作流管理变更 | `workflow-package-self-hosting` | P2 |

## P0 / P1 / P2 路线

### P0: 先建立分发更新底座

建议 change：`define-package-distribution-model`

范围：

- 定义中立 package distribution manifest。
- 定义 package install / update 的状态模型。
- 定义 managed section 与 overlay 的关系。
- 定义 settings/policy merge 的抽象规则。
- 定义 dry-run、conflict、backup、self-heal 的最小 contract。

理由：

- 这是旧版最成熟、最稀缺的资产。
- 没有 distribution model，后续 prompts、adapter setup、release governance 都没有稳定落点。
- 它决定个人环境和团队环境如何安全接收 workflow package。

### P1: 再迁移 runtime 与使用体验

建议 change：

- `port-rd-runtime-prompts`
- `define-adapter-setup-guides`
- `add-package-customization-guide`

范围：

- 对旧版 `agents/*.md` 做差异审计，补齐当前 roles 的遗漏。
- 将旧版 Codex/Gemini/Claude 调用经验拆入 adapter 文档。
- 将旧版阶段 banner 与 command tip 的价值重构为稀疏 conversation signals。
- 把旧版两仓库定制路径升级为新版 package customization guide。

理由：

- 新版已经有 role contracts，不需要先搬 prompts。
- runtime setup 文档容易过期，必须基于当前 Claude Code 和 Codex 实际使用方式重新审查。
- 对话信号要服务个人轻量体感，不能照搬旧版每个阶段的大型 banner。

### P2: 最后处理治理和平台适配

建议 change：

- `add-package-release-governance`
- `add-windows-entrypoints`
- `define-workflow-package-self-hosting`

范围：

- 迁移 version guard、bump、CHANGELOG 规则。
- 在新版 installer/updater 稳定后补 Windows entrypoints。
- 判断 `dan-next-workflow` 自身是否应以同一 package distribution 模型 self-host。

理由：

- 版本治理必须知道“哪些文件是产品资产”。
- Windows wrapper 依赖具体脚本入口，过早迁移会锁死实现形态。
- self-hosting 是高级治理能力，不应阻塞 P0。

## 不建议做的事

- 不建议创建一个总 change 叫 `migrate-claude-workflow-assets`，它会诱导目录级搬迁。
- 不建议把旧版 `CLAUDE.md` 放到新版根目录作为主控面。
- 不建议把 `agents/*.md` 原样复制到 `roles/`，因为旧版文件混合了职责、runtime、命令和路径。
- 不建议把 Gemini 继续固定为 designer 的默认实现。
- 不建议把 `.claude/commands/opsx` 和 `.claude/skills` 直接覆盖新版已有命令/技能。
- 不建议在 distribution model 明确前迁移 version guard。

## 建议的后续 changes

| 顺序 | Change | 目标 | 前置 |
|---|---|---|---|
| 1 | `define-package-distribution-model` | 建立 package manifest、install/update、managed section、overlay、policy merge | 当前分析报告 |
| 2 | `port-rd-runtime-prompts` | 对旧版 agents 和 `CLAUDE.md` 做差异审计，补齐 roles/adapters | `rd-standard-workflow` roles |
| 3 | `define-adapter-setup-guides` | 为 Claude Code 与 Codex 建立 setup 和 smoke test 文档 | adapter contract |
| 4 | `add-package-customization-guide` | 升级旧版两仓库定制路径 | distribution model |
| 5 | `add-package-release-governance` | 迁移 version guard 与 bump 机制 | distribution model |
| 6 | `add-windows-entrypoints` | 为稳定后的 installer/updater 补 Windows 入口 | installer/updater |

## 检查清单

- 覆盖研发流程：是，已映射到 phases 与 roles。
- 覆盖角色提示词：是，标记为差异审计。
- 覆盖对话入口：是，映射到 conversation surface。
- 覆盖 OpenSpec 命令/技能：是，标记为差异审计。
- 覆盖分发更新：是，标记为 P0 重构迁移。
- 覆盖项目本地覆盖：是，映射到 overlay / managed section。
- 覆盖 runtime setup：是，标记为 P1 重构迁移。
- 覆盖版本治理：是，标记为 P1/P2 延后迁移。
- 覆盖跨平台入口：是，标记为 P2 延后迁移。
- 覆盖历史 specs：是，标记为 P0/P1 需求来源。
- 未修改旧版仓库：是。
- 未复制旧版资产：是。
