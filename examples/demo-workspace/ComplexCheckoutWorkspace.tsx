import React, { memo, useMemo, useState } from "react";

window.__danmdComplexTsxExecuted = "complex tsx source should not execute";

type Money = {
  amount: number;
  currency: "USD" | "EUR" | "JPY";
};

type RiskLevel = "low" | "medium" | "high" | "critical";

type ApprovalEvent =
  | { kind: "approved"; actor: string; at: string; note?: string }
  | { kind: "rejected"; actor: string; at: string; reason: string }
  | { kind: "escalated"; actor: string; at: string; queue: "fraud" | "payments" | "manual-review" };

type CheckoutRoute = {
  id: string;
  title: string;
  owner: string;
  risk: RiskLevel;
  revenue: Money;
  conversionDelta: number;
  events: ApprovalEvent[];
  signals: Array<{
    code: string;
    label: string;
    value: number;
    threshold: number;
    trend: "up" | "flat" | "down";
  }>;
};

type RouteGroup<T extends CheckoutRoute = CheckoutRoute> = {
  label: string;
  routes: T[];
};

const routeGroups: RouteGroup[] = [
  {
    label: "Priority lanes",
    routes: [
      {
        id: "route-fast-card",
        title: "Fast card authorization",
        owner: "Risk Ops",
        risk: "medium",
        revenue: { amount: 482930, currency: "USD" },
        conversionDelta: 4.8,
        events: [
          { kind: "approved", actor: "Mika", at: "09:12", note: "Fraud velocity within envelope" },
          { kind: "escalated", actor: "Nora", at: "09:34", queue: "payments" }
        ],
        signals: [
          { code: "velocity", label: "Velocity score", value: 62, threshold: 80, trend: "flat" },
          { code: "issuer", label: "Issuer timeout", value: 14, threshold: 20, trend: "down" }
        ]
      },
      {
        id: "route-wallet-fallback",
        title: "Wallet fallback ladder",
        owner: "Payments",
        risk: "high",
        revenue: { amount: 319420, currency: "USD" },
        conversionDelta: -1.6,
        events: [
          { kind: "rejected", actor: "Ilya", at: "10:02", reason: "Fallback loop created duplicate captures" },
          { kind: "escalated", actor: "Tao", at: "10:20", queue: "manual-review" }
        ],
        signals: [
          { code: "retry-loop", label: "Retry loop", value: 91, threshold: 72, trend: "up" },
          { code: "duplicate-capture", label: "Duplicate capture", value: 8, threshold: 3, trend: "up" }
        ]
      }
    ]
  },
  {
    label: "Observation lanes",
    routes: [
      {
        id: "route-bank-transfer",
        title: "Bank transfer experiment",
        owner: "Growth",
        risk: "low",
        revenue: { amount: 112700, currency: "EUR" },
        conversionDelta: 2.2,
        events: [
          { kind: "approved", actor: "Ada", at: "11:08" }
        ],
        signals: [
          { code: "settlement-delay", label: "Settlement delay", value: 27, threshold: 48, trend: "down" },
          { code: "manual-touch", label: "Manual touch", value: 3, threshold: 12, trend: "flat" }
        ]
      }
    ]
  }
];

function formatMoney(value: Money) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: value.currency,
    maximumFractionDigits: 0
  }).format(value.amount);
}

function riskClass(level: RiskLevel) {
  return {
    low: "risk-low",
    medium: "risk-medium",
    high: "risk-high",
    critical: "risk-critical"
  }[level];
}

function summarizeRoute(route: CheckoutRoute) {
  const aboveThreshold = route.signals.filter((signal) => signal.value >= signal.threshold);
  const latestEvent = route.events.at(-1);
  return {
    aboveThreshold,
    latestEvent,
    headline: `${route.title} is owned by ${route.owner} with ${aboveThreshold.length} active signal breach${aboveThreshold.length === 1 ? "" : "es"}.`
  };
}

function useRouteSearch(groups: RouteGroup[]) {
  const [query, setQuery] = useState("");
  const normalized = query.trim().toLowerCase();
  const filteredGroups = useMemo(
    () =>
      groups
        .map((group) => ({
          ...group,
          routes: group.routes.filter((route) =>
            [route.id, route.title, route.owner, route.risk].some((value) => value.toLowerCase().includes(normalized))
          )
        }))
        .filter((group) => group.routes.length > 0),
    [groups, normalized]
  );

  return { query, setQuery, filteredGroups };
}

const SignalMeter = memo(function SignalMeter({ value, threshold, trend }: { value: number; threshold: number; trend: "up" | "flat" | "down" }) {
  const status = value >= threshold ? "breach" : "clear";
  const width = Math.min(100, Math.max(0, Math.round((value / Math.max(threshold, 1)) * 80)));

  return (
    <div className={`signal-meter signal-meter-${status}`} data-trend={trend}>
      <span className="signal-meter-bar" style={{ width: `${width}%` }} />
      <span className="signal-meter-value">{value}</span>
    </div>
  );
});

function EventBadge({ event }: { event?: ApprovalEvent }) {
  if (!event) {
    return <span className="event-badge event-badge-empty">No events</span>;
  }

  switch (event.kind) {
    case "approved":
      return <span className="event-badge event-badge-approved">Approved by {event.actor} at {event.at}</span>;
    case "rejected":
      return <span className="event-badge event-badge-rejected">Rejected by {event.actor}: {event.reason}</span>;
    case "escalated":
      return <span className="event-badge event-badge-escalated">Escalated to {event.queue} by {event.actor}</span>;
    default:
      return assertNever(event);
  }
}

function assertNever(value: never): never {
  throw new Error(`Unhandled event: ${JSON.stringify(value)}`);
}

export default function ComplexCheckoutWorkspace() {
  const { query, setQuery, filteredGroups } = useRouteSearch(routeGroups);
  const allRoutes = filteredGroups.flatMap((group) => group.routes);
  const totalRevenue = allRoutes.reduce((sum, route) => sum + route.revenue.amount, 0);
  const longestSourceStressLine = "This intentionally long JSX-adjacent string keeps stretching across the source document so danmd has to preserve line coordinates, syntax highlighting, original source copy behavior, and horizontal containment without widening the entire reader viewport or letting the source surface collide with the Reading rail, the sticky reader bar, or the document switcher controls.";

  return (
    <main className="checkout-workspace" aria-label="Complex checkout workspace">
      <header className="workspace-header">
        <div>
          <p className="eyebrow">Operational console</p>
          <h1>Checkout Route Intelligence</h1>
          <p>{longestSourceStressLine}</p>
        </div>
        <label className="route-search">
          <span>Search routes</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="route, owner, or risk" />
        </label>
      </header>

      <section className="workspace-stats">
        <article>
          <span>Total routes</span>
          <strong>{allRoutes.length}</strong>
        </article>
        <article>
          <span>Total revenue</span>
          <strong>{formatMoney({ amount: totalRevenue, currency: "USD" })}</strong>
        </article>
      </section>

      {filteredGroups.map((group) => (
        <section className="route-group" key={group.label}>
          <h2>{group.label}</h2>
          <div className="route-grid">
            {group.routes.map((route) => {
              const summary = summarizeRoute(route);

              return (
                <article className={`route-card ${riskClass(route.risk)}`} key={route.id}>
                  <header>
                    <span>{route.id}</span>
                    <strong>{route.title}</strong>
                    <EventBadge event={summary.latestEvent} />
                  </header>
                  <p>{summary.headline}</p>
                  <dl>
                    <div>
                      <dt>Owner</dt>
                      <dd>{route.owner}</dd>
                    </div>
                    <div>
                      <dt>Revenue</dt>
                      <dd>{formatMoney(route.revenue)}</dd>
                    </div>
                    <div>
                      <dt>Delta</dt>
                      <dd>{route.conversionDelta > 0 ? "+" : ""}{route.conversionDelta}%</dd>
                    </div>
                  </dl>
                  <ul className="signal-list">
                    {route.signals.map((signal) => (
                      <li key={signal.code}>
                        <span>{signal.label}</span>
                        <SignalMeter value={signal.value} threshold={signal.threshold} trend={signal.trend} />
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>
        </section>
      ))}
    </main>
  );
}
