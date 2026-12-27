# Purchasing analysis update — 27 December 2026

Implemented with original markup and synthetic data. Existing saved browser data and the existing Site audience are retained.

## Automated checks

43 checks pass with `node --test tests.mjs sticker-tests.mjs insight-tests.mjs`.

New coverage includes inclusive/leap-year day counts, unequal-window normalization, weighted acquisition prices, signed credits, missing baselines, discontinued items, account/location isolation, package-mapping differences, invoice identity collisions, document reconciliation, proposed initiative assumptions, finding evidence changes, retained review signatures, and escaped section HTML.

## Browser checks

- Created a proposed sodium chloride initiative from a price finding. Baseline/target converted to dollars per bag; owner entry required; default effective date followed the comparison window; measured/reviewed savings remained zero.
- Opened the saved initiative and followed View source finding back to the original account and analysis windows.
- Opened a complete eight-line synthetic invoice from its source finding and confirmed the displayed reconciled total, signed quantities, package prices, and base-unit prices.
- Linked a cefazolin finding to its existing active initiative. The current sample finance review stayed valid. Undo removed the link while preserving the review.
- Applied a 92-day prior window versus a 30-day current window. The comparison recomputed daily spend and the date labels correctly.
- Opened the HTML viewer and successfully downloaded a standalone static invoice HTML snapshot.
- Confirmed the three standalone section preview files are generated from seed data. The period preview renders and exposes View section HTML.
- Fixed a date-field spacing issue found during desktop review. All four inputs fit their fieldsets after the change. At 390 px, all four inputs remain within their fieldsets and the document has no horizontal overflow; wide financial tables scroll within their wrappers.
- No browser error or warning entries during the tested workflow. Restored the default viewport afterward.

## Limits

All prices, invoice records, source snapshots, and finance reviews are synthetic. New findings are stored in the browser, not a server. Static HTML previews show the seed dataset and do not execute application actions. Projections do not establish realized savings. Production EDI connectivity, price agreements, data completeness, and finance approval still require organization-specific work.
