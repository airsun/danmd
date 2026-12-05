import React from "react";

window.__danmdTsxExecuted = "demo tsx executed";

type Signal = {
  label: string;
  value: "clear" | "hold" | "review";
};

const signals: Signal[] = [
  { label: "Fraud rules", value: "clear" },
  { label: "Payment retries", value: "review" },
  { label: "Manual approval", value: "hold" }
];

export function CheckoutPanel() {
  const longStatusLine = "This deliberately long TSX source line verifies that danmd contains horizontal overflow inside the source document surface instead of widening the whole page, while preserving readable line coordinates, theme-aware syntax highlighting, original source copy behavior, and a calm implementation-reading posture across desktop and mobile viewport widths.";

  return (
    <section className="checkout-panel">
      <header>
        <p>Implementation companion</p>
        <h1>Checkout Signal Panel</h1>
      </header>
      <p>{longStatusLine}</p>
      <ul>
        {signals.map((signal) => (
          <li key={signal.label} data-state={signal.value}>
            <strong>{signal.label}</strong>
            <span>{signal.value}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default CheckoutPanel;
