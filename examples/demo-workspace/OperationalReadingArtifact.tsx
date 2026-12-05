import React, { useMemo, useState } from "react";

type Segment = "all" | "growth" | "risk" | "support";
type Trend = "up" | "flat" | "down";
type Severity = "calm" | "watch" | "urgent";

type Metric = {
  key: string;
  label: string;
  value: number;
  suffix: string;
  trend: Trend;
  severity: Severity;
  segment: Exclude<Segment, "all">;
};

type NarrativeBlock =
  | { kind: "summary"; title: string; body: string; owner: string }
  | { kind: "decision"; title: string; options: Array<{ label: string; confidence: number; tradeoff: string }> }
  | { kind: "timeline"; title: string; events: Array<{ at: string; actor: string; note: string; severity: Severity }> };

type Insight<TMetric extends Metric = Metric> = {
  id: string;
  headline: string;
  metric: TMetric;
  evidence: string[];
};

const metrics: Metric[] = [
  { key: "activation", label: "Activation lift", value: 18.4, suffix: "%", trend: "up", severity: "calm", segment: "growth" },
  { key: "fraud", label: "Fraud review load", value: 73, suffix: " cases", trend: "up", severity: "urgent", segment: "risk" },
  { key: "tickets", label: "Support deflection", value: 31, suffix: "%", trend: "flat", severity: "watch", segment: "support" },
  { key: "checkout", label: "Checkout latency", value: 420, suffix: " ms", trend: "down", severity: "calm", segment: "growth" },
  { key: "appeals", label: "Manual appeal queue", value: 44, suffix: " items", trend: "up", severity: "watch", segment: "risk" }
];

const insights: Insight[] = [
  {
    id: "insight-fast-path",
    headline: "Fast-path checkout is driving activation, but fraud review is absorbing the tail risk.",
    metric: metrics[0],
    evidence: ["New buyer conversion improved in two cohorts.", "High-risk issuers cluster around late-night traffic.", "Appeal queue is still below the rollback threshold."]
  },
  {
    id: "insight-support",
    headline: "Support deflection is stable; the next gain depends on clearer exception copy.",
    metric: metrics[2],
    evidence: ["Live chat starts fell after route-specific receipts shipped.", "Confusion remains around manual-review timing.", "Refund status pages are now the highest intent entrypoint."]
  },
  {
    id: "insight-latency",
    headline: "Latency is down enough to keep the experiment open for one more decision window.",
    metric: metrics[3],
    evidence: ["Gateway retry budget stayed under 60%.", "No new alert spikes after wallet fallback tuning.", "The p95 line is below last week's incident boundary."]
  }
];

const narrative: NarrativeBlock[] = [
  {
    kind: "summary",
    title: "Reader Intent",
    body: "This TSX file renders into a reading artifact. It is not a Markdown code fence, so the primary surface should be the rendered document.",
    owner: "Product Design"
  },
  {
    kind: "decision",
    title: "Next Operating Decision",
    options: [
      { label: "Hold rollout at 35%", confidence: 82, tradeoff: "Preserves signal quality while fraud review catches up." },
      { label: "Expand to 50%", confidence: 61, tradeoff: "Accelerates activation learning but adds manual-review pressure." },
      { label: "Rollback wallet fallback", confidence: 24, tradeoff: "Reduces queue pressure but loses the strongest growth signal." }
    ]
  },
  {
    kind: "timeline",
    title: "Last 24 Hours",
    events: [
      { at: "08:10", actor: "Growth", note: "Activation cohort crossed the minimum evidence line.", severity: "calm" },
      { at: "10:35", actor: "Risk", note: "Manual-review load touched the watch threshold.", severity: "watch" },
      { at: "13:20", actor: "Support", note: "Receipt copy reduced repeat contacts in the refund path.", severity: "calm" },
      { at: "16:05", actor: "Risk", note: "Issuer cluster triggered a temporary review rule.", severity: "urgent" }
    ]
  }
];

const shellStyle: React.CSSProperties = {
  display: "grid",
  gap: 18,
  color: "#27241f"
};

const heroStyle: React.CSSProperties = {
  display: "grid",
  gap: 12,
  border: "1px solid #d8d0c4",
  borderRadius: 8,
  padding: 18,
  background: "linear-gradient(135deg, #fffdf8 0%, #edf6f2 100%)"
};

const gridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
  gap: 12
};

function trendGlyph(trend: Trend) {
  return trend === "up" ? "up" : trend === "down" ? "down" : "flat";
}

function severityColor(severity: Severity) {
  return {
    calm: "#2f6f62",
    watch: "#93642e",
    urgent: "#9d3d31"
  }[severity];
}

function summarize<TMetric extends Metric>(items: TMetric[]) {
  return items.reduce(
    (acc, metric) => {
      acc.total += metric.value;
      acc.urgent += metric.severity === "urgent" ? 1 : 0;
      acc.watch += metric.severity === "watch" ? 1 : 0;
      return acc;
    },
    { total: 0, urgent: 0, watch: 0 }
  );
}

function MetricCard({ metric }: { metric: Metric }) {
  return (
    <article style={{ borderLeft: `5px solid ${severityColor(metric.severity)}` }}>
      <span style={{ color: "#756f66", fontSize: 12 }}>{metric.segment}</span>
      <h3 style={{ margin: "4px 0 8px" }}>{metric.label}</h3>
      <strong style={{ fontSize: 28 }}>{metric.value}{metric.suffix}</strong>
      <p style={{ margin: "8px 0 0", color: severityColor(metric.severity) }}>
        {trendGlyph(metric.trend)} · {metric.severity}
      </p>
    </article>
  );
}

function NarrativePanel({ block }: { block: NarrativeBlock }) {
  if (block.kind === "summary") {
    return (
      <article>
        <span style={{ color: "#756f66", fontSize: 12 }}>{block.owner}</span>
        <h2>{block.title}</h2>
        <p>{block.body}</p>
      </article>
    );
  }

  if (block.kind === "decision") {
    return (
      <article>
        <h2>{block.title}</h2>
        <ul>
          {block.options.map((option) => (
            <li key={option.label}>
              <strong>{option.label}</strong> · {option.confidence}% confidence
              <br />
              <span>{option.tradeoff}</span>
            </li>
          ))}
        </ul>
      </article>
    );
  }

  return (
    <article>
      <h2>{block.title}</h2>
      <ol>
        {block.events.map((event) => (
          <li key={`${event.at}-${event.actor}`} style={{ marginBottom: 10 }}>
            <strong style={{ color: severityColor(event.severity) }}>{event.at}</strong> · {event.actor}
            <br />
            <span>{event.note}</span>
          </li>
        ))}
      </ol>
    </article>
  );
}

export default function OperationalReadingArtifact() {
  const [segment, setSegment] = useState<Segment>("all");
  const visibleMetrics = useMemo(
    () => metrics.filter((metric) => segment === "all" || metric.segment === segment),
    [segment]
  );
  const visibleInsights = useMemo(
    () => insights.filter((insight) => segment === "all" || insight.metric.segment === segment),
    [segment]
  );
  const summary = useMemo(() => summarize(visibleMetrics), [visibleMetrics]);

  return (
    <main style={shellStyle} aria-label="Operational reading artifact">
      <section style={heroStyle}>
        <p className="eyebrow">Rendered from TSX</p>
        <h1 style={{ margin: 0 }}>Operating Decision Brief</h1>
        <p style={{ margin: 0, maxWidth: 820 }}>
          A self-contained TSX file can now produce a reading artifact directly. Use the segment controls to see React state, typed data, unions, generics, and memoized summaries working inside the sandboxed document.
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {(["all", "growth", "risk", "support"] as Segment[]).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setSegment(item)}
              style={{
                border: `1px solid ${segment === item ? "#2f6f62" : "#cfc6b8"}`,
                borderRadius: 4,
                background: segment === item ? "#e3f1ec" : "#fffdf8",
                padding: "7px 10px",
                font: "inherit",
                cursor: "pointer"
              }}
            >
              {item}
            </button>
          ))}
        </div>
      </section>

      <section style={gridStyle}>
        <article>
          <span>Total signal</span>
          <strong style={{ display: "block", fontSize: 26 }}>{summary.total.toFixed(1)}</strong>
        </article>
        <article>
          <span>Watch items</span>
          <strong style={{ display: "block", fontSize: 26 }}>{summary.watch}</strong>
        </article>
        <article>
          <span>Urgent items</span>
          <strong style={{ display: "block", fontSize: 26 }}>{summary.urgent}</strong>
        </article>
      </section>

      <section style={gridStyle}>
        {visibleMetrics.map((metric) => (
          <MetricCard key={metric.key} metric={metric} />
        ))}
      </section>

      <section style={gridStyle}>
        {visibleInsights.map((insight) => (
          <article key={insight.id}>
            <span style={{ color: severityColor(insight.metric.severity), fontSize: 12 }}>{insight.metric.label}</span>
            <h2>{insight.headline}</h2>
            <ul>
              {insight.evidence.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </article>
        ))}
      </section>

      <section style={gridStyle}>
        {narrative.map((block) => (
          <NarrativePanel key={block.title} block={block} />
        ))}
      </section>
    </main>
  );
}

