# Pharmacy workflow review - synthetic data

Reviewed December 27, 2026. All identifiers, account references, prices, invoice movements, and outcomes are synthetic. January 2027 is a future demonstration window.

## Reproduce locally

Run `node serve.mjs` and open the printed URL. Existing browser edits are preserved by an additive sample migration. A clean browser starts with 173 ledger lines and six initiatives. Do not reset a browser containing feedback you wish to keep.

## New product review

Select Purchasing analysis, Oct-Dec 2026, All locations, All accounts, then New product review. Default analysis windows are Jul-Sep versus Oct-Dec 2026.

| Sample supplier item | Expected classification | Evidence |
| --- | --- | --- |
| DEMO-012 on Hospital WAC | New to facility | Previously purchased at Infusion center, but no earlier Hospital purchase. |
| DEMO-013 on Hospital GPO | New to facility | New synthetic NDC; another Cefazolin presentation does not establish history for this NDC. |
| DEMO-003 on Hospital WAC | New to account | Earlier Hospital GPO invoices remain visible across account filters. |
| DEMO-014 on Community standard | Absent in prior window | Earlier March invoice predates the comparison baseline. |

Open DEMO-003, inspect earlier GPO invoices, enter a reviewer/note, and save Reviewed. The queue updates and offers Undo. Open DEMO-013 and create a Proposed initiative; supply an owner. Its prefilled 10% target is labeled an assumption, and its linked source remains available from Savings initiatives.

## Drug hierarchy

Select Drug hierarchy. Choose Anti-infectives, Injection vial, Cefazolin, then Sample manufacturer B. The result is DEMO-NDC-00013. Product evidence opens its package mapping, provenance, and matching invoices. Clear filters restores all 14 catalog records. These are illustrative labels and synthetic IDs, not validated real-world NDCs or clinical equivalence.

## Account mix reconciliation

Open Savings initiatives and the Cefazolin account mix review. Choose Reconcile later purchases. Use:

| Field | Sample value |
| --- | --- |
| Baseline window | Oct 1-Dec 31, 2026 |
| Reconciliation window | Jan 1-Jan 31, 2027 |
| Source | DEMO-HOSP-WAC |
| Destination | DEMO-HOSP-GPO |
| Confirmed shifted units | 200 |
| Review references | Use Fill synthetic review references, or enter clearly labeled sample values. |

The maximum supported shift is 250 whole units. Preview shows $436.80 baseline, $360.00 attributed destination cost, and $76.80 savings. Record the reconciliation; the initiative becomes Active and the reporting period switches to January. The full source invoices stay intact; only measurement projections allocate shares. Original planning assumptions remain labeled separately.

Filter Hospital pharmacy in Savings. The existing GPO initiative measures $563.20 after excluding the allocated destination share. Together with $76.80 reconciliation savings, the total is $640.00. Credits participate in both the allocation and remaining price measurement. Opening a complete invoice still shows the original ledger quantities and amounts.

Reload and reopen the initiative to confirm the saved reconciliation remains current. A separate sample finance review can cover its measured savings. Relevant evidence changes invalidate reconciliation and its affected finance review; no stale allocation continues claiming savings.

## Validation performed

- 77 automated checks across five test files cover classification, mapping conflicts/aliases, credits, date and quantity limits, overlap blocking, conservation of net spend/units, evidence invalidation, double-count prevention, and escaping.
- Browser review covered queue classification, saved purchasing review, proposal creation/linkage, cascading hierarchy, live reconciliation preview, saved reconciliation, and the $640 Hospital total.
- At 390-pixel mobile viewport, hierarchy controls stack and the page has no horizontal overflow; wide evidence tables scroll within their containers.
- Each new purchasing section exposes View HTML and a standalone static snapshot. Six seed-data section previews are generated with `node build-section-previews.mjs`.

## Production gaps

Authorized McKesson EDI specifications and sample testing, licensed/reference product mapping, authenticated users and approvals, durable server-side storage, organization audit history, feed completeness controls, and independently verified account eligibility/movement evidence remain outside this POC.
