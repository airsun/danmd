# Raw Learning: Reader Browser Identity

## Learning

Browser-level identity is useful for a reader because users often navigate by tab strip before returning to the in-app reading surface.

For danmd, the right split is:

- Favicon: stable product recognition.
- Browser title: current reading state.
- In-app UI: reading controls only when they improve the document experience.

For favicon work, 16px readability should be treated as the source of truth. A calmer icon can look polished at 32px but disappear in the browser tab strip. A transparent favicon needs an especially clear silhouette because it cannot lean on a filled app tile for contrast. If the target mood is retro, crisp pixel geometry communicates it more directly than rounded strokes plus warm colors. Character details can exist at larger sizes, but the smallest size should still read through one dominant feature.

## Follow-Up Ideas

- Consider a PNG fallback only if older browser support becomes explicit.
- If multiple danmd windows become common, title ordering can be revisited to put filename before extracted document title.
