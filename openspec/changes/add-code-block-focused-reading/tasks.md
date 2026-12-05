## 1. Code Fixtures And Demo Content

- [x] 1.1 Add fixture Markdown covering supported highlighted code, long lines, unsupported language identifiers, unlabeled fences, and Mermaid exclusion.
- [x] 1.2 Add product-like demo workspace content with realistic JavaScript/JSON/shell or configuration snippets.
- [x] 1.3 Update server/API verification expectations so code-heavy fixtures and demo documents are discoverable.

## 2. Highlighter Dependency And Vendor Serving

- [x] 2.1 Add `highlight.js` to project dependencies and update the lockfile.
- [x] 2.2 Verify the installed package layout and choose the smallest browser-compatible asset path or adapter that fits the no-build SPA.
- [x] 2.3 Extend the local vendor route to serve only the required highlighter assets with path containment checks.
- [x] 2.4 Add verification for served highlighter assets.

## 3. Markdown Code Block Identification

- [x] 3.1 Extend the Markdown fence renderer to keep `mermaid` blocks on the existing Mermaid path.
- [x] 3.2 Identify every other fenced code block with a stable code id.
- [x] 3.3 Store code block metadata separately from Mermaid diagram and table metadata.
- [x] 3.4 Preserve original code text as the copy source of truth.

## 4. Inline Code Figure Rendering

- [x] 4.1 Implement language normalization and supported-language detection.
- [x] 4.2 Implement whole-block syntax highlighting for supported inline Code Figures.
- [x] 4.3 Implement escaped plain fallback for unsupported, unlabeled, or failed highlighting cases.
- [x] 4.4 Render inline Code Figures with language label, contained overflow, Copy action, and Focus action.
- [x] 4.5 Style inline Code Figures so long lines scroll inside the figure and do not create page-level horizontal overflow.

## 5. Code Focus

- [x] 5.1 Implement Code Focus entry with source document and source section context.
- [x] 5.2 Render highlighted code as the primary object in the existing Focus layer pattern.
- [x] 5.3 Render stable line numbers aligned with code lines.
- [x] 5.4 Implement wrap/no-wrap mode without leaving Code Focus.
- [x] 5.5 Implement comfortable and compact density modes while preserving line numbers and highlighting.
- [x] 5.6 Implement Esc/close behavior that returns to the original Code Figure location or preserved reading position.

## 6. Copy And Feedback

- [x] 6.1 Implement inline Code Figure copy using original code text.
- [x] 6.2 Implement Code Focus copy using original code text, not highlighted HTML.
- [x] 6.3 Add lightweight copy feedback for inline and focused copy actions.
- [x] 6.4 Reuse or lightly factor existing copy feedback logic only where it reduces local duplication.

## 7. Theme-Aware Syntax Styling

- [x] 7.1 Add light and dark syntax color tokens to the existing CSS theme variables.
- [x] 7.2 Style common highlight.js token scopes using project-owned CSS rather than importing a stock theme.
- [x] 7.3 Verify inline and focused code surfaces retain readable contrast in light and dark resolved themes.

## 8. Verification

- [x] 8.1 Verify supported language code renders with syntax highlighting and language label.
- [x] 8.2 Verify Mermaid fenced blocks still render as Mermaid figures and not Code Figures.
- [x] 8.3 Verify unsupported and unlabeled code blocks render escaped plain code without breaking the document.
- [x] 8.4 Verify long inline code lines do not create page-level horizontal overflow on desktop or mobile.
- [x] 8.5 Verify inline copy and Code Focus copy write original code text to the clipboard.
- [x] 8.6 Verify Code Focus opens with document context, line numbers, wrap/no-wrap, density controls, and Esc return.
- [x] 8.7 Verify light/dark theme compatibility for inline Code Figures and Code Focus.
- [x] 8.8 Run default verification and browser verification, including desktop and mobile code screenshots.
