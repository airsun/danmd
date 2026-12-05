# Project Overlay

这个文件记录本地项目事实。它属于项目，不属于 package。bootstrap 不应覆盖已有内容。

## Project

- name: `danmd`
- owner: `<individual-or-team>`
- primary runtime: `codex`

## Stack

- language: JavaScript (ES modules)
- framework: browser SPA without a frontend build framework
- package manager: npm
- runtime: Node.js >=20

## Paths

- source directories:
  - `src`
  - `public`
- test directories:
  - `tests`
- docs directories:
  - `docs`

## Commands

- install: `npm install`
- build: none
- test: `npm run verify`
- lint: none

## Workflow Boundary

当前希望 `rd-standard-workflow` 接管：

- spec: 已由对话探索推进，进入 design 前需要落为 accepted artifact
- solution design: 当前阶段；下一步产出 `.vibe/runs/<run-id>/design.md`
- implementation:
- review:
- test:
- verification:

暂不接管：

- deployment:
- production operations:
- external approvals:

## Local Notes

- 2026-05-22：已刷新到最新 `rd-standard-workflow`，包含可选 `design-assistant` skill bridge。
- 当前人工声明阶段：`solution-design`。
- 若本阶段需要 OD 助手，先创建 `design-assist-brief.md`，再将 `design-assist-result.md` 回流到正式 `design.md`。
