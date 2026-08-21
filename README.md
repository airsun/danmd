# danmd

`danmd` is a local Markdown reader shaped around Mermaid-heavy technical docs.

It starts from the command line, opens in your browser, keeps the current document as the reading focus, and lets Mermaid diagrams move from quiet inline figures into a focused diagram-reading view.

`danmd` runs as a single local background instance. Running the command again reuses the same service, points it at the new file or directory, prints the current service address, and returns to the shell.

The Reading rail keeps each project's active Reading set and a user-global, newest-first History of the 30 most recently opened persistent documents. History survives service restarts, reopens files from other projects in the same page and service, and is stored locally at `~/.danmd/history.json`.

## Try The Product Demo

```bash
npm install
npm run demo
```

This opens the demo workspace at:

```text
examples/demo-workspace/
```

Use it like a small real docs set:

- Open `README.md` and read normally.
- Switch to `architecture.md` from the left Reading rail.
- Return to `README.md`, then reopen `architecture.md` from History.
- Close `architecture.md` from Reading and confirm it remains in History.
- Drag one Markdown or TSX file from Finder onto the visible Reading rail; drag-open temporary files are session-only and excluded from History.
- Hover a Mermaid figure and click `Focus`.
- Use `Readable`, zoom, `Overview`, and `Source`.
- Press `Esc` to return to the original reading position.

For a terminal-only smoke check:

```bash
npm run demo:no-open
```

## Install Or Link The CLI

You can use `danmd` without installing it globally:

```bash
npm run open -- README.md
npm run open -- docs/
```

For local development, link this checkout as a command:

```bash
npm install
npm link
danmd README.md
danmd docs/
danmd .
```

To remove the local link:

```bash
npm unlink -g danmd
```

To install this checkout globally without a live development link:

```bash
npm install -g .
danmd README.md
```

After the package is published, the install command will become:

```bash
npm install -g danmd
```

## Use It On Your Own Docs

From this repository, use `npm run open -- <path>`:

```bash
# Open one Markdown file
npm run open -- README.md

# Open a docs directory
npm run open -- docs/

# Open the current project directory
npm run open -- .
```

After `danmd` is installed or linked as a command, use the shorter form:

```bash
# Open one Markdown file
danmd README.md

# Open a docs directory
danmd docs/

# Open the current project directory
danmd .
```

Each command prints one line like this and then returns:

```text
danmd: http://127.0.0.1:4187/
```

Repeated commands reuse that same service address:

```bash
danmd README.md
danmd docs/
danmd .
```

Stop the background service when you are done:

```bash
danmd --stop
```

From this repository without linking:

```bash
npm run open -- --stop
```

Useful options:

```bash
npm run open -- docs/ --no-open
npm run open -- docs/ --port 4187
```

## Verification

```bash
npm run verify
```

Run full browser verification when Playwright is available:

```bash
NODE_PATH=/Users/gunegg/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules npm run verify -- --browser
```

Browser verification writes screenshots to:

```text
/tmp/danmd-desktop.png
/tmp/danmd-mobile.png
```

## Product Shape

The first version is intentionally narrow:

- Current document first.
- Navigation stays secondary.
- Mermaid renders as a low-distraction figure while reading.
- Diagram Focus prioritizes seeing the diagram clearly over forcing the whole graph to fit.
- Mermaid render failures stay local to the affected figure.

Not in V1: Markdown editing, Mermaid editing, Git integration, Electron packaging, remote documents, or a heavy file manager.
