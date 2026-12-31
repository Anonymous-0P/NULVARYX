# NULVARYX interface

## Color and typography

Use the shared variables in `apps/web/src/app/globals.css`. Light mode is the default for new visitors. The header switch stores a preference in `nx_theme`. Read it in the root layout so the initial response and hydrated page have the same theme.

| Role | Light | Dark |
| --- | --- | --- |
| Page | #FAFAF7 | #151615 |
| Surface | #FFFFFF | #1C1D1C |
| Heading and primary action | #1B1C19 / #1C1D1A | #F6F5EE / #F5F4ED |
| Body | #50534E | #C5C6BF |
| Secondary text | #656761 | #A5A69F |
| Rule | #DEDFD9 | #343532 |
| Orange mark and active indicator | #EF5521 | #FF6937 |
| Accent text and focus | #B03810 | #FF946B |

Use the high-contrast accent for text. Reserve the brighter orange for the folded N, illustration details and current location. Pair status colors with words or icons. Keep the terminal dark across both themes. Use Geist for reading and headings, Space Grotesk for the wordmark, and JetBrains Mono for commands, technical fields and the globe labels. The homepage uses a system serif italic for the second line of its headline.

## Layout and interaction

- Keep primary navigation short. Place the most-used learning destinations in the header, secondary destinations in Platform, and search in the header and mobile menu. Preserve Ctrl/Cmd+K, Escape and visible keyboard focus.
- Use an open canvas, thin rules, flat surfaces and a single clear primary action. Keep controls near 44 px. Use a 4 px spacing unit, 7 px control radius and 10 px panels. Reserve shadows for floating content.
- The homepage globe links to lessons. Its arcs are decorative. Markers and labels activate the same buttons. Keyboard users can open the suggested link or press Escape to return focus. Support pause and reduced motion.
- Use the same three geometric illustrations in path selection, path details and the next lesson. Keep modules, minutes, progress and difficulty in text.
- Place a game directly below each concept. Keep the explanation, guided exercise and knowledge check accessible without solving a game. Pair the star icons with a numeric count. Use a marked current step, selectable tiles or a dial with keyboard and touch controls. Announce feedback and move focus to the next concept only on request. Respect reduced motion for star animations.
- In Labs, group each machine’s topic, level, flag count and action into one row. Expand the row for its brief, challenges and recent activity. Keep the use policy visible before launch. On phones keep the action beside the name and move metadata below.
- Use native controls, Lucide line icons and Radix focus management for menus and dialogs. Keep lesson tools in drawers on small screens. Include real pending, retry, unsaved, empty and unavailable states.
- Keep the same navigation across Overview, Study planner, Learning report, Skill tree, Activity and Notifications. Use a drawer for the full list on narrow screens. Provide arrow controls for widget ordering and a date editor alongside drag gestures. Show target status in words and label catalog minutes as estimates. Print reports on white without navigation or account controls.
- Offer a searchable list alongside the zoomable skill tree. Include values and dates alongside the practice calendar. Keep badges and notification state legible in text. Preserve keyboard access and focus when opening a detail, changing folders or following a badge link.
- Keep audit filters visible above results. Separate draft changes from applied filters and disable export until they agree. Label actor and subject values in narrow layouts.
- Keep educational models explicitly labeled. Pair the highlighted DNS route with sender, receiver, clock and cache state in text. Provide keyboard controls and a description of modeling assumptions.
- In lesson history, give each title a keyboard-accessible disclosure with publication status and current version. Show field changes relative to the preceding stored revision and use UTC timestamps.
