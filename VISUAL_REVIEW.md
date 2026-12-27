# Pharmacy visual review — 2026-12-26

The black-and-mint theme was reviewed in the browser at 1440 × 1000 and 390 × 844 CSS pixels. Both local fonts loaded. The phone document had no horizontal page overflow; wide financial tables retain their own horizontal scroll.

## Contrast measurements

Values use the computed foreground colors inspected in the browser and the brightest applicable gradient stop, a conservative background for light text. The priority icon uses the darkest mint paper stop. WCAG 2 ratios and signed APCA Lc values are separate measurements. APCA was calculated with the upstream apca-w3 0.1.9 package as a local QA tool; it is not part of the deployed app.

| Element | Foreground | Background | Size / weight | WCAG 2 ratio | APCA Lc |
| --- | --- | --- | --- | --- | --- |
| Display heading | #f9f8f9 | #000000 | 44–52 px / 400 | 19.82:1 | -103.4 |
| Body and table text | #f9f8f9 | #1b1b1b | 16 px / 400 | 16.26:1 | -102.0 |
| Secondary task text | #e5e5e4 | #1b1b1b | 15 px / 600 | 13.66:1 | -89.5 |
| Primary action label | #fcfcfd | #303030 | 15 px / 500 | 12.87:1 | -100.8 |
| Inset input text | #f9f8f9 | #131313 | 16 px / 400 | 17.54:1 | -102.8 |
| Priority star icon | #10241a | #6ee3ad | 22 px icon; 44 px target | 10.28:1 | 74.6 |
| Warning status label | #fff0d8 | #30281a | 15 px / 500 | 12.95:1 | -95.5 |
| Control boundary | #888888 | #292929 | non-text boundary | 4.10:1 | -35.0 |
| Input boundary | #888888 | #131313 | non-text boundary | 5.24:1 | -38.0 |

The measured reading-text pairs exceed 4.5:1 and absolute Lc 75. The priority star is a non-text icon, not fluent reading text. Measured interactive boundaries exceed 3:1 and absolute Lc 30. Disabled controls are separately styled and are not represented as active control contrast passes. These sampled measurements do not establish complete WCAG conformance or replace a screen-reader audit.

## Functional browser checks

- Marked an acquisition-price task important; it moved to the first row.
- Confirmed purchasing and savings figures were identical before and after marking.
- Reloaded and confirmed the flag persisted.
- Filtered to Important only and confirmed the single marked task.
- Removed a flag with the keyboard and restored it with undo.
- Marked and filtered a savings initiative; finance review status remained unchanged.
- Opened and closed phone navigation; selecting a destination closed the menu.
- Verified 44 × 44 CSS-pixel priority targets and local font loading.
- Checked phone chart coordinates use a 305 × 235 viewBox so labels are not scaled down from a desktop chart.
- Reduced-motion CSS disables the peel and control transition, retaining a static marked state.

## Limits

No live McKesson feed or production account was used. No NVDA/VoiceOver session, exhaustive assistive-technology audit, or every possible custom data combination was tested. The separately supplied font-license files remain in the deployment.
