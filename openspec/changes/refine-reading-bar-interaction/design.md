## Context

`danmd` currently renders a sticky top bar with the current document title, a current-section label, and a numeric progress value. The document title opens the transient document switcher, and the theme preference introduced by the previous change is exposed as an expanded Appearance section inside that switcher.

That shape is functional, but real workspace reading puts more pressure on two areas: repeated filenames need path context, and switching between recently opened documents needs a clearer "open docs" signal. At the same time, theme selection remains a low-frequency reader preference and should not consume persistent bar space or a fixed switcher footer.

## Goals / Non-Goals

**Goals:**

- Make the top bar read as a quiet reading orientation strip rather than an app toolbar.
- Show current document identity using filename/title plus visible relative path context.
- Show the current open document count without introducing a persistent tab strip.
- Keep progress as a simple visual cue and avoid heading tick marks in the default bar.
- Keep current section as a lightweight location hint, not a full outline navigator.
- Improve switcher document recognition with filename, path, and current-document emphasis.
- Move theme selection into a compact switcher-header menu that opens only on demand.
- Ensure explicit file launches take precedence over stored document state.
- Present the document switcher as a compact right-aligned popover rather than a modal-like panel.
- Remove visual duplication in the reading bar: repeated section filename, progress number inside the open-docs control, and double bottom rules.
- Constrain the reading bar to the reader column with static document identity, the compact switcher entry, and one progress line.
- Align the left reading rail's document list with the Markdown content start so navigation stays secondary to the reading surface.
- Keep the sticky reading bar visually separated from wide tables and other full-bleed reading objects by using a slightly wider, more opaque surface and bottom safety padding.
- Treat the zero-document reader state as explicit empty state, not as a fallback to the launch target or last active file.
- Treat explicit single-file launch as authoritative even when sibling-directory discovery fails because the directory cannot be scanned.
- Preserve the no-persistent-theme-controls rule in the main reading bar.

**Non-Goals:**

- Adding a persistent left or right outline sidebar.
- Building full heading navigation, search, sorting, filtering, or document management.
- Adding closable tabs or multi-window behavior.
- Adding new theme modes or CLI theme flags.
- Changing Markdown rendering, Mermaid Focus, Table Focus, server APIs, or CLI launch behavior.

## Decisions

### 1. Treat the top bar as an orientation strip

The top bar should answer "what am I reading?", "where am I?", and "how many documents are open?" without becoming a command surface. The document identity remains the main clickable area for opening the switcher; other controls stay visually subordinate.

Alternative considered: turn the top bar into a tool-heavy navigation bar. That would make document switching and theme controls more obvious, but it conflicts with the reader-first direction and steals attention from the Markdown content.

### 2. Use visible path context for document identity

The current document area should show a title or filename and a relative path line. Long paths can be visually compressed with ellipsis, but the switcher should retain enough path text to distinguish repeated names.

Alternative considered: keep only the document title and rely on switcher details. That fails when users open multiple `README.md`, `design.md`, or `tasks.md` files from different directories.

### 3. Use progress as a line, not heading ticks

Reading progress should remain quickly scannable. Heading tick marks are excluded from the default bar because they imply structural navigation without naming the sections, and a true outline belongs in an optional side area later.

Alternative considered: render heading ticks along the progress bar. This adds visual detail, but it is not directly actionable or descriptive enough for careful reading.

### 4. Keep section text as a hint, not navigation

The current section label can show a simple heading path when available, such as `Parent section / Current section`. It should not open or replace a full outline by default in this change.

Alternative considered: add outline selection now. That requires side-area layout decisions and would expand this change beyond the top bar and switcher refinement.

### 5. Represent open documents with count plus switcher emphasis

The top bar should expose `Open N` as a compact signal. The switcher remains the place where opened documents are listed and the current one is emphasized with strong but quiet visual treatment.

Alternative considered: render a persistent tab strip. That competes with the reading surface and becomes cramped for long paths or many documents.

### 6. Move theme preference to a compact switcher menu

Theme selection should live in the switcher header as a compact menu showing the current preference (`System`, `Light`, or `Dark`). Opening the menu shows the three choices; the expanded Appearance section should be removed.

Alternative considered: keep the Appearance section at the bottom of the switcher. It is easy to implement, but it reserves visible space for a low-frequency preference and distracts from document switching.

### 7. Let explicit file launch override stored active document

When the launch context is `file` mode, `context.defaultDocument` represents the user's explicit CLI target and should win over `stored.activePath`. Stored active document restoration should remain useful for directory launches.

Alternative considered: always restore the stored active document first. That preserves continuity for directories, but it makes `danmd README.md` feel broken when the same root previously stored another active document.

### 8. Use a right-aligned popover for document switching

The document switcher should behave like a compact popover anchored near the top bar's open-docs area. It should not blur the whole page or read as a modal. This keeps switching accessible while preserving reading context.

Alternative considered: keep the left-side floating panel with backdrop blur. It is simple and visible, but it feels heavier than the action and visually disconnects from the `Open N` entry point.

### 9. Simplify the reading bar's visual signals

The middle section hint should hide when it duplicates the document title or filename. `Open N` should remain purely a document-switching control, while progress should be expressed as a single line integrated with the bar's bottom boundary. The numeric percent should not sit inside the `Open N` button.

Alternative considered: keep title, section, open count, numeric progress, progress line, and border all visible. The screenshot showed this makes the bar feel like several components stacked together instead of one orientation strip.

### 10. Decouple reading bar from shell and rail layout

The reading bar should live inside the reader column rather than above the entire shell. It should carry a static filename/title and path above the progress line, while switching remains attached to the compact `Open N` control. The left reading rail should begin its document list at the Markdown content baseline so secondary navigation does not sit higher than the content.

Alternative considered: keep the full-width sticky bar and tune its spacing. That still leaves the bar visually covering both the left rail and document body, and keeps document identity coupled to a hoverable control area.

### 11. Give sticky overlap a safe surface

Wide tables can extend slightly outside the text column and pass underneath the sticky reading bar while the user scrolls. The reading bar should therefore use a modest horizontal safety bleed, a near-solid background, and bottom padding below the progress line so table borders and header cells do not visually touch or show through the top orientation strip.

Alternative considered: only increase the margin above tables. That helps at rest, but it does not solve the scrolling overlap state where a table moves behind the sticky bar.

### 12. Make empty reading state explicit

When the user closes the final document in Reading, the reader should clear `activePath` and `document` and render a neutral empty identity such as `No active document`. The reading bar must not use launch context, stored context, or the previous document as a fallback identity in this state. The document switcher can still open, but it should show `Open 0` and no current document.

Alternative considered: keep showing the launch target as general workspace context. That makes the empty state look like the last document is still participating in reading, which conflicts with the user's explicit close action.

### 13. Let file mode survive denied directory scans

When the user launches `danmd path/to/file.md`, the requested file is the primary intent. The server should not require a successful scan of the file's parent directory before it can render that file. If `/api/files` cannot scan the file-mode root because the directory returns `EPERM` or `EACCES`, it should return a one-file list containing the explicitly opened Markdown file. Directory-mode launches still require directory scanning and should surface a permission error when the root cannot be scanned.

Alternative considered: require users to grant broader Desktop/Documents access before any file can open. That is accurate for directory browsing, but too heavy for explicit file reading where the user already provided the target path.

## Risks / Trade-offs

- [Risk] Showing full path context can make the top bar visually crowded. -> Mitigation: use a two-line document identity area with subdued path text and responsive truncation.
- [Risk] `Open N` may be mistaken for a tab control. -> Mitigation: make it a compact count associated with the switcher entry, not a standalone tab strip.
- [Risk] Compact theme menu may be less discoverable than an expanded section. -> Mitigation: keep the current preference label visible in the switcher header and verify the menu opens reliably.
- [Risk] Section hints can still feel noisy on short documents. -> Mitigation: keep section text muted and allow it to fall back to a neutral location label rather than duplicating title-heavy content.
- [Risk] Mobile layout may run out of horizontal space. -> Mitigation: prioritize document identity and open count, then collapse section text and numeric progress before path identity.
- [Risk] Removing the backdrop makes outside-click behavior more important. -> Mitigation: close the switcher when clicking outside the popover and top bar controls.
- [Risk] Hiding duplicated section text can make the center area look empty on short docs. -> Mitigation: allow the grid to breathe; only show the hint when it adds new location information.
- [Risk] Static document identity in the reader-column bar can crowd long paths. -> Mitigation: keep the title and path on two truncated lines and avoid attaching hover or switcher behavior to that area.
- [Risk] Lowering the left rail can make navigation less immediately visible. -> Mitigation: align the active document item with the Markdown content start and keep the rail sticky during reading.
- [Risk] Expanding the sticky reading bar can make it feel heavy. -> Mitigation: limit the bleed to the reader object's natural overhang and keep the progress line as a single hairline.
- [Risk] Empty reader controls can become less self-explanatory without a path line. -> Mitigation: keep the neutral empty identity visible while the rail and switcher expose available documents.
- [Risk] File-mode fallback hides sibling documents when scanning is denied. -> Mitigation: keep the requested document readable and continue showing permission errors for directory-mode roots that cannot be scanned.

## Migration Plan

1. Update reading bar rendering to include static document identity, open count, and progress line inside the reader column.
2. Update switcher rendering to strengthen open document identification and current-document emphasis.
3. Replace the expanded Appearance section with a compact header theme menu.
4. Adjust file-mode boot selection so explicit file targets override stored active documents.
5. Convert the switcher surface to a right-aligned popover with outside-click close behavior.
6. Keep document identity static in the reader-column bar while retaining path context in the reading rail and document content.
7. Keep existing theme preference storage and resolution behavior unchanged.
8. Add sticky reading bar safety padding and surface treatment for wide-object overlap.
9. Clear reading bar document identity when the final document is closed and keep empty-state controls stable.
10. Add file-mode `/api/files` fallback for denied parent-directory scans.
11. Extend browser verification for path visibility, open count, compact theme menu behavior, explicit file launch priority, popover placement, reader-column confinement, left rail/content alignment, wide-table overlap protection, zero-document empty state, single-file permission fallback, and absence of persistent theme controls.

Rollback is straightforward: restore the previous reading bar and switcher markup while leaving document loading and theme state helpers intact.

## Open Questions

- Should clicking the section hint eventually open an optional outline side area, or should outline entry live only inside the switcher?
- Should the full path be exposed via `title` attributes for hover inspection in addition to visible truncated text?
