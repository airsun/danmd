## Why

Code blocks now have syntax highlighting, copy actions, and Focus support, but their visual surface still reads like a soft Markdown object: rounded card, warm paper panel, pill controls, and figure-like chrome. Code reading would feel more purposeful if code blocks adopted a flatter retro terminal surface that signals "inspectable code/command output" without turning `danmd` into an IDE.

## What Changes

- Restyle inline Code Figures with flatter terminal-like surfaces, harder edges, lower shadow, tighter chrome, and command-style controls.
- Restyle Code Focus as a full-screen terminal reading pane with a clear status line, stable line coordinates, and compact command controls.
- Keep syntax highlighting, copy behavior, wrap/no-wrap, density controls, and Esc return behavior unchanged.
- Keep code blocks integrated with the reader theme while giving them a distinct terminal object identity.
- Preserve accessibility and readability: text contrast, contained overflow, mobile fit, and non-IDE behavior remain required.
- Explicitly avoid terminal emulation, code execution, editing, tabs, split panes, command prompts that imply execution, or decorative scanline/glitch effects that reduce readability.

## Capabilities

### New Capabilities

- `code-block-terminal-surface`: Covers the visual and interaction surface for inline Code Figures and Code Focus when presented as flat, retro terminal-like reading objects.

### Modified Capabilities

- None.

## Impact

- Primarily affects `public/styles.css` for Code Figure and Code Focus styling, syntax palette tuning, control shape, spacing, borders, and light/dark terminal surface tokens.
- May lightly affect `public/app.js` if control labels or status-line markup need to support terminal-style presentation.
- Extends browser verification to cover terminal surface properties, such as reduced radius/shadow, command-style controls, line coordinate stability, contrast, desktop/mobile fit, and absence of IDE/terminal-emulator controls.
- Does not add dependencies, change Markdown parsing, alter syntax highlighting behavior, alter copy source behavior, or change CLI/server APIs.
