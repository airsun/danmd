# Code Block Terminal Showcase

This document is a dense visual test for `danmd` code surfaces. It is meant to be opened directly:

```bash
danmd examples/code-block-terminal-showcase.md --no-open
```

Use it to inspect:

- inline Code Figure chrome
- syntax highlighting in supported languages
- copy and focus command controls
- long-line horizontal scrolling
- Code Focus padded line coordinates
- plain and unsupported language fallback behavior

## JavaScript Control Flow

```js
export function scoreIncident(signal) {
  const latencyScore = signal.p95LatencyMs > 850 ? 3 : 1;
  const errorScore = signal.errorRate > 0.02 ? 5 : 0;
  const customerScore = signal.customerReports > 2 ? 8 : 0;

  if (signal.fallbackHealthy && errorScore + latencyScore >= 7) {
    return {
      action: "shift-traffic",
      percent: Math.min(40, signal.retryBudgetPercent + 15),
      reason: "primary route is degraded but fallback is healthy"
    };
  }

  return {
    action: customerScore > 0 ? "page-oncall" : "observe",
    percent: 0,
    reason: "insufficient evidence for route shift"
  };
}
```

## JSON Payload

```json
{
  "runId": "terminal-surface-demo-001",
  "route": "card-us-east",
  "fallback": "card-us-central",
  "window": "10m",
  "thresholds": {
    "errorRate": 0.02,
    "p95LatencyMs": 850,
    "retryBudgetPercent": 25
  },
  "flags": ["copy", "focus", "sticky-line-coordinates", "contained-overflow"],
  "notes": "Quotes, braces, numbers, booleans, and arrays should all stay readable."
}
```

## Bash With A Long Line

```bash
curl -sS "https://checkout.internal.example/routes/card-us-east?window=10m&include=latency,error-rate,retry-budget,operator-decision,incident-correlation,downstream-channel-health,synthetic-checks,customer-report-rollup" | jq '.decision | {action, percent, reason, evidenceCount: (.evidence | length)}'
```

## Shell Session Output

```sh
danmd examples/code-block-terminal-showcase.md --no-open
open http://127.0.0.1:55464/
```

## CSS Terminal Tokens

```css
:root {
  --code-terminal-panel-bg: #f1ede3;
  --code-terminal-chrome-bg: #e5dece;
  --code-terminal-border: #9a8f7c;
  --code-terminal-command-ink: #315f56;
}

.code-figure {
  border: 1px solid var(--code-terminal-border);
  border-radius: 2px;
  box-shadow: none;
}
```

## YAML Runbook Slice

```yaml
change: refine-code-block-terminal-surface
surface:
  frame: hard-border
  radius: 2px
  shadow: none
  controls:
    - "[copy]"
    - "[focus]"
    - "[wrap:on]"
verification:
  desktop: true
  mobile: true
  themes:
    - light
    - dark
```

## Diff Patch

```diff
-  border-radius: 8px;
-  box-shadow: var(--soft-object-shadow);
+  border-radius: 2px;
+  box-shadow: none;

-  <button>Copy</button>
+  <button aria-label="Copy code">[copy]</button>
```

## HTML / XML Escaping

```html
<section data-surface="terminal-code">
  <button aria-label="Copy code">[copy]</button>
  <button aria-label="Open Code Focus">[focus]</button>
  <pre><code>&lt;operator decision&gt; &amp; "route shift"</code></pre>
</section>
```

## Markdown Source Block

````markdown
# Nested Markdown Sample

The next fence is intentionally shown as source text.

```mermaid
flowchart LR
  Reader --> CodeFigure
  CodeFigure --> CodeFocus
```
````

## Plain Text Fallback

```
Plain code remains escaped:
<operator decision> & "route shift" are text, not HTML.
Tabs, spaces, and long text should remain inside the code surface.
```

## Unsupported Language Fallback

```routeplan
route card-us-east when error-rate > 2% and fallback healthy then shift-traffic 20%
route card-us-east when customer-reports > 2 then page-oncall
```

