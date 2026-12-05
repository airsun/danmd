# Raw Learning

- For this MVP, avoiding Vite/Electron kept the product shape lighter: Node server plus static browser modules is enough.
- Mermaid ESM requires serving relative chunk files from its distribution directory, not just the top-level module.
- The clearest product boundary is still the two-state model: Read Mode for text, Diagram Focus for diagrams.
- Verification should include at least one invalid Mermaid block so failure isolation does not regress.
- Even during MVP testing, a product-like demo workspace gives a truer read on whether the experience feels real.
- A CLI reader feels much more product-like when the command is a launcher/control surface and the local service lifecycle is hidden in one reusable background instance.
