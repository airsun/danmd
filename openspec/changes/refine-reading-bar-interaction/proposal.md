## Why

The reader's top bar currently works, but its signals are still closer to an application status bar than a reading-oriented orientation strip. As `danmd` starts handling real workspaces with repeated filenames, multiple opened documents, and theme preference, the reader needs clearer document identity and faster document switching without making controls feel persistent or heavy.

## What Changes

- Refine the top reading bar into a lightweight reading orientation strip.
- Show the current document with enough path context to distinguish repeated filenames in real project trees.
- Keep reading progress as a simple visual signal rather than adding heading tick marks.
- Treat current section as a lightweight location hint, not a full navigation surface.
- Keep outline or section selection out of the default layout; it can be introduced later as an optional side area.
- Show how many documents are currently open in the active `danmd` instance.
- Improve the document switcher so opened documents are easier to identify and switch between by filename and path.
- Move theme selection out of the expanded Appearance area and into a compact menu in the document switcher header.
- Make explicit file launches override any stored active document from the same root.
- Refine the document switcher from a modal-like left panel into a compact right-aligned popover.
- Remove duplicated section text, progress digits inside the open-docs control, and stacked bottom lines from the reading bar.
- Decouple the reading bar from shell-wide layout and section state, constraining a static document identity, compact switcher entry, and progress line to the reader column.
- Align the left reading rail's document list with the Markdown content start so navigation no longer sits above the reading surface.
- Give the sticky reading bar enough surface, opacity, and bottom breathing room when wide tables or other full-bleed reading objects scroll underneath it.
- Clear reader-column document identity when the final open document is closed, instead of falling back to the launch target or last opened file.
- Let explicit single-file launches keep working when sibling-directory scanning is denied, such as macOS-protected Desktop folders.
- Preserve the rule that theme controls are not persistent in the main reading bar.
- No breaking changes to CLI, server APIs, Markdown parsing, Mermaid Focus, Table Focus, or stored reading state shape.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `mermaid-focused-reading`: Refine current document context, transient document switching, and low-distraction reader controls so the reader exposes path identity, open document count, compact theme preference access, and lightweight reading position without becoming a heavy application toolbar.

## Impact

- Affects `public/app.js` for reading bar rendering, switcher rendering, progress labels, open document count, and compact theme menu interactions.
- Affects `public/styles.css` for reading bar layout, path treatment, switcher list hierarchy, compact theme menu styling, and mobile responsiveness.
- Affects `scripts/verify.js` for browser checks around path visibility, open document count, theme menu placement, and absence of persistent theme controls.
- Affects reader boot selection logic so `danmd <file.md>` always lands on the requested file even when stored state exists for that root.
- No new runtime dependencies.
