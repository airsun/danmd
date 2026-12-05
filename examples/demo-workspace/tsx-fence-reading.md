# TSX Fence Reading Contrast

This Markdown file intentionally contains a `tsx` code fence. It should stay a code-reading block and should not trigger file-level TSX document rendering.

```tsx
export function InlineTsxExample() {
  const label = "Inline TSX code stays code";

  return (
    <section className="inline-tsx-example">
      <h2>{label}</h2>
      <p>Because this appears inside Markdown, danmd reads it as code.</p>
    </section>
  );
}
```

The whole-file TSX rendering path only applies when the opened document itself is a `.tsx` file.

