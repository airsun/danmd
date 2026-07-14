## 1. Zen Preference

- [x] 1.1 Add browser verification for Standard default, Zen control state, keyboard behavior, cross-document persistence, and scroll preservation; run it and confirm the new assertions fail before implementation
- [x] 1.2 Implement normalized Zen preference state, persistence, root styling attribute, reading-bar control, keyboard toggle, and Escape behavior until the preference tests pass

## 2. Desktop Reading Rail

- [x] 2.1 Add browser verification for the compact Zen signal rail, overlay expansion without document reflow, keyboard retention, delayed collapse/cancellation, document-selection collapse, and transient pin; run it and confirm failure before implementation
- [x] 2.2 Implement desktop signal presentation, overlay expansion state, delegated pointer/focus handling, cancelable collapse timer, accessible pin control, and quiet reading-bar styling until desktop tests pass

## 3. Mobile And Focus Continuity

- [x] 3.1 Add browser verification for explicit mobile Zen drawer controls, close paths, page fit, reduced-motion behavior, and return from Diagram/Table/Code Focus; run it and confirm failure before implementation
- [x] 3.2 Implement the mobile drawer/backdrop behavior, responsive Zen styles, reduced-motion treatment, and Focus continuity until mobile and focused-reading tests pass

## 4. Verification

- [x] 4.1 Run the complete `npm run verify` suite and browser verification, resolve every regression, and confirm all checks pass
- [x] 4.2 Validate `add-zen-reading-mode` strictly and review implementation evidence against every Zen requirement and scenario

## 5. Deep Zen State And Idle Contract

- [x] 5.1 Add browser verification that fails against the compact-shell implementation: desktop idle Zen has no visible reading bar, rail column, brand, counts, or document icons; only the bounded progress hairline and left-edge signal remain
- [x] 5.2 Replace the single expanded-rail model with normalized `idle | top | rail` exposure state, preserve transient pin/mobile state separately, and reset timers and incompatible state across rerender, mode, and viewport changes
- [x] 5.3 Convert desktop Zen to a true single-column document layout and implement the bounded idle signals without changing Standard mode or document rendering

## 6. Independent Desktop Intent Surfaces

- [x] 6.1 Add failing browser coverage for 16 px top/left intent zones, mutually exclusive unpinned exposure, keyboard-driven reveal, pinned-rail coexistence, 400 ms collapse/cancellation, and document-selection return to idle
- [x] 6.2 Implement the existing reading bar as a top overlay no taller than 48 px and the existing Reading rail as a left overlay no wider than 296 px, with 160 ms reveal motion and no document reflow
- [x] 6.3 Verify active-document horizontal position, width, and scroll invariants across idle, top, rail, pin, document navigation, and Escape paths

## 7. Mobile Deep Zen

- [x] 7.1 Add failing mobile browser coverage for idle chrome absence, the progress-line reveal target, 44 px touch access, compact-bar timeout, drawer focus restoration, and preserved links, selection, scrolling, and ordinary document taps
- [x] 7.2 Implement the top reveal target, compact reading-bar exposure, existing drawer handoff, 2 second post-drawer collapse, and lifecycle-safe timer cancellation without using hover or edge-swipe gestures

## 8. Deep Zen Verification

- [x] 8.1 Capture and inspect desktop idle/top/rail/pinned and mobile idle/bar/drawer screenshots, including reduced-motion states, and make visual absence plus viewport-fit assertions durable in `scripts/verify.js`
- [x] 8.2 Run syntax checks, the complete non-browser and browser verification suites, and strict OpenSpec validation; resolve every regression and audit each refined Zen scenario against direct evidence
