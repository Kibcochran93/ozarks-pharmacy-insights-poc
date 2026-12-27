# Account mix update — 27 December 2026

## Behavior

- Account mix tab compares WAC, GPO, and 340B net spend with explicit sample mappings, retains Other/Unmapped in reconciliation, and shows WAC quantity shares per item/location.
- The seed extension adds 62 synthetic invoice/credit lines across four accounts. Combined seed: 161 lines across seven accounts and three locations. Existing saved browser data receives an additive, idempotent update; conflicts preserve existing records.
- Findings open prior/current invoice evidence and full invoice documents. Account filtering never imports hidden comparison prices from other scopes.
- Scenarios retain a chosen GPO/340B reference and editable assumed quantity, use a WAC source scope, and save as Proposed planning initiatives. Measured/reviewed savings are zero for cross-account scenarios, independently of status. Eligibility and cross-account attribution are not implemented.
- Existing initiatives may link mix evidence without financial/review changes. Relinking retains scenario assumptions. Undo is supported.
- Source links reopen saved dates/location and clear the single-account filter to reveal comparison accounts. CSV and HTML source/preview features are included.

## Validation

59 automated checks pass with `node --test tests.mjs sticker-tests.mjs insight-tests.mjs account-mix-tests.mjs`.

Browser checks:

1. Opened the account mix view after additive migration; prior initiatives and existing stickers remained present.
2. Reviewed a cefazolin WAC finding, selected a 340B reference, and changed the assumed quantity to 100 vials. The preview forecast was $346.10 using 33 rounded monthly units.
3. Created the proposed initiative, supplied its owner, and confirmed its WAC scope was fixed and only Proposed status was available.
4. Reloaded and opened the saved record. Source assumptions, reference type, and quantity persisted; measured/reviewed savings stayed at zero and the review action was disabled.
5. Followed View source mix finding. Relinked the existing record and confirmed the reference/quantity survived; tested Undo.
6. Filtered to DEMO-HOSP-WAC. GPO totals became zero; an albumin finding showed no comparable reference and did not offer scenario creation.
7. Downloaded the account mix CSV successfully. The standalone account mix HTML preview rendered and exposed View section HTML.
8. Checked desktop presentation and 390 px layout. Type cards and date inputs fit, wide tables remained inside scroll wrappers, and there was no horizontal page overflow. Restored the default viewport.
9. No browser error/warning entries during these checks.

All records are synthetic. Changes remain browser-local; the published Site audience is preserved.
