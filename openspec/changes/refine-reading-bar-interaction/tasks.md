## 1. Reading Bar Orientation

- [x] 1.1 Restructure reading bar markup around current document identity, section hint, progress, and open document count.
- [x] 1.2 Display current document title or filename with visible relative path context.
- [x] 1.3 Add compact `Open N` signal derived from the current open document list.
- [x] 1.4 Replace numeric-only progress emphasis with a simple visual progress signal.
- [x] 1.5 Keep current section as a muted location hint and avoid heading tick marks or default outline UI.
- [x] 1.6 Preserve document switcher entry through the current document identity area.

## 2. Document Switcher Refinement

- [x] 2.1 Improve Open group labeling to include the current open document count.
- [x] 2.2 Make opened documents identifiable by filename or title and relative path.
- [x] 2.3 Strengthen current-document emphasis in the switcher without making navigation visually primary.
- [x] 2.4 Ensure selecting another document closes the switcher and restores the reading interface.

## 3. Compact Theme Menu

- [x] 3.1 Remove the expanded Appearance section from the switcher body.
- [x] 3.2 Add a compact theme preference control to the switcher header.
- [x] 3.3 Add an on-demand menu with `System`, `Light`, and `Dark` options.
- [x] 3.4 Show the current theme preference in the compact control and selected menu option.
- [x] 3.5 Preserve existing theme preference persistence, system resolution, and Mermaid rerender behavior.
- [x] 3.6 Keep theme controls absent from the main reading bar when the switcher is closed.

## 4. Responsive And Visual Treatment

- [x] 4.1 Update CSS for the refined reading bar hierarchy across light and dark themes.
- [x] 4.2 Update CSS for switcher open-document hierarchy and compact theme menu.
- [x] 4.3 Ensure long paths truncate gracefully without hiding document identity.
- [x] 4.4 Ensure mobile layout prioritizes document identity and open count while reducing secondary text.

## 5. Verification

- [x] 5.1 Extend browser verification for visible path context in the reading bar.
- [x] 5.2 Verify `Open N` updates as documents are opened and is reflected in the switcher.
- [x] 5.3 Verify the compact theme menu opens on demand and applies `System`, `Light`, and `Dark`.
- [x] 5.4 Verify no expanded Appearance section remains in the switcher body.
- [x] 5.5 Verify no persistent theme controls, outline controls, or document-management controls appear in the main reading bar.
- [x] 5.6 Verify document switching, theme persistence, Mermaid rerendering, Focus interactions, and mobile fit still pass.
- [x] 5.7 Capture updated desktop and mobile screenshots for the refined top bar and switcher.
- [x] 5.8 Run syntax checks, default verification, strict OpenSpec validation, and browser verification.

## 6. Feedback Polish

- [x] 6.1 Make explicit file-mode launch prefer `context.defaultDocument` over stored active document.
- [x] 6.2 Hide the section hint when it duplicates the current document title or filename.
- [x] 6.3 Remove progress percent from the `Open N` control.
- [x] 6.4 Merge progress and reading bar bottom boundary into a single visual line.
- [x] 6.5 Convert the document switcher to a compact right-aligned popover without a full-page backdrop.
- [x] 6.6 Add outside-click close behavior for the switcher popover.
- [x] 6.7 Update browser verification for explicit file launch priority, duplicate section suppression, single progress line, and right-aligned popover behavior.
- [x] 6.8 Re-run syntax checks, default verification, strict OpenSpec validation, and browser verification.

## 7. Layout Decoupling Feedback

- [x] 7.1 Move the reading bar from the global shell into the reader column so it no longer overlays the left rail.
- [x] 7.2 Remove current-section text and hoverable document identity controls from the reading bar.
- [x] 7.3 Keep static document identity and relative path context in the reader-column bar.
- [x] 7.4 Update CSS so the reader-column bar carries static identity, the Open entry, and one progress line while the left rail document list aligns with the Markdown content start.
- [x] 7.5 Update browser verification for reader-column confinement, static document identity, and rail/content alignment.
- [x] 7.6 Re-run syntax checks, default verification, strict OpenSpec validation, and browser verification.

## 8. Sticky Overlap Polish

- [x] 8.1 Add modest horizontal safety bleed to the sticky reading bar without covering the reading rail.
- [x] 8.2 Increase reading bar opacity and bottom padding so wide tables do not show through or touch the progress line.
- [x] 8.3 Update browser verification for wide-table overlap coverage and bottom breathing room.
- [x] 8.4 Re-run syntax checks, default verification, strict OpenSpec validation, and browser verification.

## 9. Empty Reading State Polish

- [x] 9.1 Stop falling back to launch context or last opened file identity when no document is active.
- [x] 9.2 Render a neutral empty reading-bar identity and `Open 0` after the final Reading document is closed.
- [x] 9.3 Keep empty-state switcher, theme menu, and rendering menu actions on the empty reader surface.
- [x] 9.4 Update browser verification for zero-document identity, no stale path line, no current switcher document, and service health.
- [x] 9.5 Re-run syntax checks, default verification, strict OpenSpec validation, and browser verification.

## 10. File Mode Permission Fallback

- [x] 10.1 Add a context-aware file listing path that can fall back to the explicitly opened file in file mode.
- [x] 10.2 Keep directory-mode root scan permission errors explicit rather than silently pretending the directory is empty.
- [x] 10.3 Update server `/api/files` to use context-aware listing.
- [x] 10.4 Add verification for a single Markdown file inside a non-scannable parent directory.
- [x] 10.5 Re-run syntax checks, default verification, strict OpenSpec validation, and browser verification.
