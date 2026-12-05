## 1. Reading List State

- [x] 1.1 Rename the frontend state model from open-docs semantics toward Reading List semantics while preserving migration from existing `openDocs` localStorage.
- [x] 1.2 Ensure repeated opens of the same document deduplicate and activate the existing Reading List entry.
- [x] 1.3 Persist Reading List entries, active document, and existing per-document scroll positions across reloads.

## 2. Reading Rail UI

- [x] 2.1 Replace the transient open-docs switcher as the primary document surface with a compact left reading rail on desktop.
- [x] 2.2 Render Reading List entries with active state, document name/path metadata, and a compact close control distinct from selection.
- [x] 2.3 Preserve mobile readability by keeping the rail collapsed or overlay-accessible without page-level horizontal overflow.

## 3. Close Behavior

- [x] 3.1 Implement close behavior for non-active Reading List entries without changing the active document.
- [x] 3.2 Implement close behavior for the active entry by selecting a predictable remaining entry.
- [x] 3.3 Implement final-entry close as an empty workspace state without stopping the danmd service.

## 4. Related Docs

- [x] 4.1 Derive Related Docs for same-directory Markdown companions of the active document.
- [x] 4.2 Derive Related Docs for OpenSpec change companion artifacts when the active document is inside an OpenSpec change.
- [x] 4.3 Derive Related Docs for Vibe run phase artifacts when the active document is inside a Vibe run.
- [x] 4.4 Exclude or mark documents already present in the Reading List so Related Docs does not duplicate Reading entries.
- [x] 4.5 Opening a Related Docs entry adds or activates it in the Reading List.

## 5. Single Workspace Handoff

- [x] 5.1 Ensure repeated CLI/skill opens update the same page and add or activate the target document in the Reading List.
- [x] 5.2 Keep explicit `danmd --stop` as the service lifecycle control; closing documents must not stop the service.

## 6. Verification

- [x] 6.1 Extend server/API or frontend unit-style verification for Reading List persistence and deduplication.
- [x] 6.2 Extend browser verification for left rail rendering, entry switching, close behavior, final empty workspace, and Related Docs separation.
- [x] 6.3 Run `npm run verify` and browser verification when practical.
