import React from "react";

window.__danmdTsxExecuted = "tsx fixture executed";

type RouteState = "ready" | "warning" | "blocked";

export interface CheckoutPanelProps {
  routeId: string;
  state: RouteState;
  approvals: string[];
}

export function CheckoutPanel({ routeId, state, approvals }: CheckoutPanelProps) {
  const longStatusLine = "This deliberately long TSX line verifies that the source-document reader contains horizontal overflow inside the source surface instead of widening the whole page or overlapping reader chrome, and it keeps going with additional implementation-adjacent context about checkout route approvals, retry states, fraud signals, manual escalation notes, payment provider diagnostics, and source reading ergonomics across desktop and mobile viewports.";

  return (
    <section className={`checkout-panel checkout-panel-${state}`} data-route-id={routeId}>
      <header>
        <p className="eyebrow">Route state</p>
        <h1>{routeId}</h1>
      </header>
      <p>{longStatusLine}</p>
      <ul>
        {approvals.map((approval) => (
          <li key={approval}>{approval}</li>
        ))}
      </ul>
    </section>
  );
}
