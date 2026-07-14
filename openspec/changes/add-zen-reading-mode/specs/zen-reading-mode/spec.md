## ADDED Requirements

### Requirement: Persistent Reader-level Zen preference
The system SHALL provide Standard and Zen reading preferences at the Reader level and SHALL apply the selected preference across documents in the current reader context.

#### Scenario: Reader has no stored Zen preference
- **WHEN** the reader starts without a stored Zen preference
- **THEN** the reader uses Standard reading mode

#### Scenario: User enters Zen mode
- **WHEN** the user activates the Zen control while reading a document
- **THEN** the reader enters Zen mode without reloading or navigating away from the current document
- **AND** the active document and scroll position remain unchanged

#### Scenario: Zen preference persists
- **WHEN** the user enables Zen mode and later reloads or opens another document in the same reader context
- **THEN** the reader restores Zen mode

#### Scenario: User uses the Zen keyboard shortcut
- **WHEN** focus is not in an editable control and the user presses the unmodified `Z` key
- **THEN** the reader toggles between Standard and Zen modes

#### Scenario: User types in an editable control
- **WHEN** an input, textarea, select, or editable surface has focus and the user presses `Z`
- **THEN** the reader does not change reading mode

### Requirement: Idle Zen is a document-only reading surface
The system SHALL preserve complete document visuals and reading capabilities while keeping workspace chrome latent in idle Zen mode.

#### Scenario: Desktop Zen becomes idle
- **WHEN** Zen mode is active on a desktop viewport and no workspace chrome is intentionally exposed
- **THEN** the reader uses a single document column with no layout track reserved for the Reading rail
- **AND** the reading-bar container, rail background, brand, Reading and Related counts, document icons, and reader controls are not visible
- **AND** only a top reading-progress hairline no taller than 2 px and a left-edge signal no wider than 2 px or taller than 40 px remain visible outside the document

#### Scenario: User reads rendered content in idle Zen
- **WHEN** idle Zen is active
- **THEN** Markdown typography, links, Mermaid figures, tables, code figures, and all inline content visuals remain complete and interactive
- **AND** ordinary document scrolling, link activation, text selection, and object Focus entry remain available

#### Scenario: Chrome exposure changes
- **WHEN** top or left workspace chrome appears or disappears in Zen mode
- **THEN** the active document's horizontal position, width, and scroll position remain unchanged

### Requirement: Desktop Zen exposes top and left chrome independently
The system SHALL expose the reading bar and Reading rail as intentional non-reflowing overlays with mutually exclusive unpinned state.

#### Scenario: Pointer enters the top intent zone
- **WHEN** the pointer enters the top 16 px of a desktop idle Zen viewport
- **THEN** the existing reading bar appears as an overlay no taller than 48 px
- **AND** the Reading rail remains hidden unless it is explicitly pinned

#### Scenario: Pointer enters the left intent zone
- **WHEN** the pointer enters the leftmost 16 px of a desktop idle Zen viewport
- **THEN** the existing Reading rail appears as an overlay no wider than 296 px
- **AND** the reading bar remains hidden

#### Scenario: Pointer moves between intent zones
- **WHEN** unpinned Zen chrome is exposed and the pointer enters the other intent zone
- **THEN** the newly intended surface replaces the previously exposed surface
- **AND** both surfaces are not exposed together

#### Scenario: Keyboard focus enters hidden chrome
- **WHEN** keyboard focus enters a control in the hidden reading bar or Reading rail
- **THEN** the corresponding chrome appears before the control is operated
- **AND** remains visible while focus stays within it

#### Scenario: Interaction leaves exposed chrome
- **WHEN** pointer and keyboard focus both leave the exposed surface and the rail is not pinned
- **THEN** the surface remains stable for 400 ms
- **AND** returns to idle if interaction does not return

#### Scenario: Interaction returns during the grace period
- **WHEN** pointer or keyboard focus returns before delayed collapse completes
- **THEN** the pending collapse is cancelled
- **AND** the intended surface remains exposed

#### Scenario: User selects a document from the rail
- **WHEN** the user opens a Reading or Related document from an unpinned Zen rail
- **THEN** the selected document becomes active
- **AND** the reader returns to idle Zen without changing the document's restored scroll behavior

### Requirement: Transient desktop rail pin
The system SHALL allow the desktop Zen rail to be temporarily pinned for consecutive document-management actions.

#### Scenario: User pins the rail
- **WHEN** the user activates the pin control in the exposed desktop Zen rail
- **THEN** the rail remains visible after pointer and keyboard focus leave it
- **AND** the reading bar may be exposed without hiding the pinned rail

#### Scenario: User unpins the rail
- **WHEN** the user deactivates the pin control
- **THEN** the rail returns to the ordinary mutually exclusive delayed-collapse behavior

#### Scenario: Reader reloads while rail was pinned
- **WHEN** the page reloads after the user pinned the rail
- **THEN** Zen preference remains restored
- **AND** the reader starts unpinned in idle Zen

### Requirement: Mobile Zen uses explicit top reveal and drawer access
The system SHALL provide touch access to reading tools and Reading/Related Docs without hover, edge swipes, or content-wide tap interception.

#### Scenario: Mobile Zen starts
- **WHEN** Zen mode is active on a mobile viewport
- **THEN** the active document and top progress hairline are visible
- **AND** the reading bar and Reading drawer are hidden

#### Scenario: User activates the top progress target
- **WHEN** the user activates the accessible touch target associated with the top progress hairline
- **THEN** the compact reading bar appears
- **AND** the target provides at least 44 px of touch height without intercepting document content below it

#### Scenario: User opens the mobile Reading drawer
- **WHEN** the user activates the Reading control in the revealed bar
- **THEN** the complete Reading and Related surface opens as an off-canvas drawer over the document
- **AND** focus moves to the drawer close control

#### Scenario: User closes the mobile Reading drawer
- **WHEN** the drawer is open and the user activates its close action, presses Escape, selects a document, or activates the backdrop
- **THEN** the drawer closes and focus returns to the Reading trigger
- **AND** the compact reading bar remains available temporarily

#### Scenario: Mobile toolbar becomes inactive after drawer use
- **WHEN** the drawer has closed and the user does not interact with the compact reading bar for 2 seconds
- **THEN** the reader returns to mobile idle Zen

#### Scenario: User interacts with document content
- **WHEN** mobile Zen is idle or its bar is exposed
- **THEN** links, text selection, scrolling, and ordinary taps below the top reveal target retain their native behavior

### Requirement: Zen exposure is transient and lifecycle-safe
The system SHALL persist only the Reader-level Zen preference and SHALL normalize all chrome exposure state across lifecycle boundaries.

#### Scenario: Reader reloads in Zen mode
- **WHEN** the reader reloads with Zen stored as its preference
- **THEN** Zen mode is restored
- **AND** chrome exposure, rail pin, pointer state, mobile drawer state, and pending collapse timers reset to idle defaults

#### Scenario: Reader changes viewport class
- **WHEN** the viewport crosses between desktop and mobile behavior while Zen mode is active
- **THEN** incompatible desktop or mobile transient states and timers are cleared
- **AND** the reader enters the correct idle presentation for the new viewport class

#### Scenario: Reader rerenders while a collapse is pending
- **WHEN** document, theme, rendering, switcher, or menu state causes the shell to rerender
- **THEN** stale exposure timers cannot mutate detached chrome or restore an obsolete state

### Requirement: Accessible, Focus-compatible, and motion-aware Zen interaction
The system SHALL keep Zen controls operable across keyboard, assistive technology, object Focus, and reduced-motion settings.

#### Scenario: Assistive technology inspects Zen controls
- **WHEN** Zen, chrome exposure, drawer, or pin state changes
- **THEN** relevant controls expose descriptive accessible names and current pressed or expanded state
- **AND** a closed mobile drawer is inert and hidden from the accessibility tree

#### Scenario: User opens object Focus from Zen mode
- **WHEN** the user opens Diagram, Table, or Code Focus while Zen mode is active
- **THEN** the existing object Focus experience opens with its complete visual surface and controls
- **AND** closing object Focus returns to the same document, scroll position, and Zen preference
- **AND** unpinned chrome returns idle while an explicitly pinned rail remains pinned

#### Scenario: User presses Escape while the rail is pinned
- **WHEN** the desktop Zen rail is pinned and no higher-priority surface is open
- **THEN** pressing Escape unpins the rail and returns the reader to idle Zen
- **AND** focus returns to the reader rather than interacting with hidden rail controls

#### Scenario: User presses Escape in Zen mode
- **WHEN** Zen mode is active and the user presses Escape
- **THEN** the highest-priority open Focus, switcher, menu, mobile drawer, or exposed chrome surface closes first
- **AND** Escape returns to Standard mode only when no higher-priority transient surface is open

#### Scenario: User prefers reduced motion
- **WHEN** the operating system requests reduced motion
- **THEN** top and left chrome presentation does not depend on animated transitions
- **AND** exposure, delayed collapse, focus, drawer, and pin semantics remain operable

### Requirement: Deep Zen has browser-verifiable visual invariants
The system SHALL provide automated evidence that idle Zen is visually latent and that chrome exposure does not reflow content.

#### Scenario: Desktop idle Zen is captured
- **WHEN** browser verification captures a desktop idle Zen screenshot
- **THEN** the screenshot contains the active document, progress hairline, and bounded left-edge signal
- **AND** it does not contain a persistent reading bar, rail column, brand, document icons, or Reading/Related counts

#### Scenario: Desktop overlays are exercised
- **WHEN** browser verification exposes top chrome, left chrome, and the pinned-rail exception
- **THEN** bounding-box assertions prove the active document keeps the same horizontal position and width
- **AND** state assertions prove unpinned surfaces are mutually exclusive

#### Scenario: Mobile Zen states are captured
- **WHEN** browser verification captures mobile idle, compact-bar, and drawer states
- **THEN** each state fits the viewport without horizontal overflow
- **AND** document interaction below the top reveal target remains operable
