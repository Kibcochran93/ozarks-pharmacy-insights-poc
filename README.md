# Ozarks Pharmacy Insights — purchasing and savings POC

An independent review prototype using entirely synthetic purchasing data. No live McKesson account, order submission, patient data, or vendor code is used.

## Run and verify

Requires Node.js 22 or later. No package installation is needed.

```powershell
node serve.mjs
node --test tests.mjs sticker-tests.mjs insight-tests.mjs account-mix-tests.mjs workflow-tests.mjs
```

Open the printed local URL. Static deployment output is `dist/`. The Site is registered in `.openai/hosting.json`.

## Included

- Four responsive views: overview, purchasing analysis, savings initiatives, data and integration.
- A pharmacy purchasing review queue prioritizes changed savings evidence and meaningful acquisition price increases, with direct links to the item/account evidence. The latest selected invoice date remains visible.
- 173 synthetic invoice/credit lines (99 core, 62 account-mix, and 12 workflow examples), March 2026-January 2027, 14 illustrative products, seven mapped sample accounts across three locations, six initiatives, and two sample finance reviews.
- Period, location, and account filters; text search; sortable purchasing columns; invoice evidence.
- Create/edit initiatives, normalized per-base-unit baselines/targets, activation and effective dates, forecasts, observed savings, and local review evidence.
- A synthetic X12 004010 810 interchange with three invoices/four lines and $924.40 total. Preview/import without downloads, or download and upload `.edi`, `.x12`, or `.txt` files.
- Normalized CSV import/export, including signed credit rows; report exports, review notes, and reset.
- Browser-local persistence. Changes are not shared between devices or people. Export reports or review notes for review outside this browser.
- One-step undo for imports, initiative changes, reviews, and reset, available until reload. Reporting filters persist across views; purchasing and initiative searches are retained separately during the session.

## Savings methods

Annual opportunity = (baseline cost per base unit − target cost per base unit) × forecast monthly base units × 12. Active and proposed initiatives enter this pipeline; paused initiatives do not.

Measured price savings = baseline cost × actual signed base units − actual net invoice amounts, limited to the same supplier item/account/location after the effective date. Credits reverse spend and quantities. Negative outcomes remain visible. Proposed initiatives do not claim measured savings. Historical measurements remain for paused initiatives.

Reviewed savings are measurements within the current sample review’s coverage. The review saves a data snapshot. New/changed evidence, baseline, scope, or effective date makes the review stale. Sample finance reviews are editable local records, not authenticated approvals.

One initiative per item/account/location prevents overlapping attribution in this prototype. The baseline is a user-supplied assumption; this system does not establish that a purchasing change caused the observed price change. Rebates, discounts, freight, tax, inventory consumption, clinical outcomes, and labor costs are outside this model.

## McKesson integration boundary

The EDI module is a deliberately limited sample adapter, not a McKesson-certified parser or a verified McKesson production format. It uses test-mode ISA, IN/004010 groups, 810 invoices, BIG dates, N1 BY/ST with qualifier 92, IT1 supplier item qualifier VC and order UOM PK, PID descriptions, CTT line counts, TDS totals, and SE/GE/IEA controls. Package normalization uses a fixed synthetic catalog. Unknown segments, qualifiers, accounts, item mappings, and mismatched totals are rejected; no batch is applied when any row has a blocking issue.

Idempotence key: supplier + purchasing account + invoice ID + line ID. Exact repeats are skipped, conflicting identities are blocked, and item pack-size/UOM changes require mapping rather than silent conversion. This is invoice-level replay protection; production transport needs its own interchange/message registry.

Production prerequisites:

1. Obtain the pharmaceutical trading-partner companion guide and approved invoice/credit test files from McKesson for Ozarks’ accounts. Confirm EDI versions, sender/receiver IDs, product identifiers, order/price units, account/ship-to mappings, credit-memo conventions, and allowance/charge treatment.
2. Confirm approved transport and acknowledgment requirements with McKesson. Live receiving, sender validation, 997/999 acknowledgments, and transport monitoring are not implemented here.
3. Build a server-side receiver with durable raw-message retention, interchange deduplication, reconciliation, quarantined errors, retries, and operational monitoring. Credentials remain server-side.
4. Add account-approved item/master-price feed mapping (832 or another supported delivery) if available. Catalog/price ingestion is not implemented.
5. Add organization authentication, roles, durable records, audit events, backup/restore, finance approval workflows, and source-to-ledger reconciliation before production data.

The user suggested `https://github.com/nickcheek/McKesson`. Its README documents PHP search, lookup, and ordering with identity/secret/account/B2B key inputs. Its compatibility with Ozarks’ pharmaceutical accounts is unverified. It is not installed or used by this EDI-focused prototype.

## Suggested director review

Start with Overview. Open a high-spend item, inspect its package and unit costs, and review the Cefazolin initiative. In Data & integration, preview and apply the sample 810. Reimport it to confirm duplicate handling. Return to Savings initiatives: the affected sample reviews now need updating. Record a new sample review and export the result. Capture feedback through the built-in review guide.

## References reviewed

- CPS public product/module descriptions: https://cps.com/our-technology/cps-optimizer
- McKesson’s public Connect description includes purchasing history reporting and interoperability; account-specific interfaces require confirmation: https://www.mckesson.com/pharmacy-technology/pharmaceutical-ordering/drug-returns/
- User-suggested wrapper README: https://github.com/nickcheek/McKesson
- User-suggested healthcare UX principles, applied to purchasing worklists, explicit units, error prevention, feedback, readability, and reversible changes: https://fuselabcreative.com/ehr-interface-design-principles-ux-and-usability-challenges/

This prototype contains original source, synthetic data, and no copied proprietary CPS templates or rules.

## Period comparison, price review, and invoice detail

Purchasing analysis includes period comparison, price-change review, invoice detail, account mix, new-product review, drug hierarchy, and the existing All purchasing view. Analysis windows accept separate prior and current ranges, with inclusive calendar-day normalization and non-overlap validation. Location and account filters apply to all sections. Reporting-period selection resets the analysis dates; custom analysis dates do not change the Savings reporting window. Missing historical data is shown as unavailable evidence rather than a zero-price baseline.

Price-change review uses positive-invoice quantity-weighted package prices, compares the same item/account/location and pack mapping, and ranks findings by absolute annualized price impact. Current-window price impact is the price difference times positive current purchased packs; annualized impact scales that amount by 365/current days. Signed credits affect net spend and daily spend, while acquisition-price averages use positive purchases. Projections are separate from measured or reviewed savings.

Review finding opens prior and current invoice lines. Each line opens the complete synthetic invoice/credit document, keyed by supplier, purchasing account, and invoice ID. The document shows package quantities, base-unit conversion, package and normalized unit prices, signed net amounts, reconciled total, and links to savings records. Invoice search and CSV exports respect the selected analysis window and scope.

Create savings initiative prepopulates a Proposed record from a comparable price finding. The suggested baseline and target use the higher/lower observed cost per base unit, monthly volume is annualized from the current-window positive quantity, and the default effective date is the day after the current analysis window. An owner and justification are required. No measured savings are claimed while Proposed. Existing initiatives can instead link the finding without changing their financial assumptions or finance review. Source windows and an invoice evidence snapshot are retained, and View source finding reopens the live analysis for that scope. One initiative per item/account/location remains enforced.

Each new section and complete invoice document has View HTML and a downloadable static HTML snapshot. Six seed-data HTML previews are published under `dist/sections/`; expand View section HTML in each preview to inspect the original section markup. Rebuild previews with `node build-section-previews.mjs` after relevant changes. These preview files are static; all application actions remain in the main app.

Validation: `node --test tests.mjs sticker-tests.mjs insight-tests.mjs account-mix-tests.mjs workflow-tests.mjs` (77 checks). Review notes and data remain browser-local. No proprietary CPS HTML, source code, assets, or real purchasing records were imported into this prototype; the comparison methods above are independently documented in this repository.

## Pharmacy UX acceptance checklist

The user's 14 EHR usability principles are applied to the purchasing and savings scope. This prototype is not an EHR or a dispensing system.

| Principle | Pharmacy implementation |
| --- | --- |
| Consistency and standards | Shared navigation, filters, actions, status names, currency formats, and a bounded documented X12 mapping. |
| Visibility of system state | Persistent sample/live-connection status, selected invoice window, row counts, local save status, and import history. |
| Match with the real world | Medication/strength descriptions, supplier item IDs, package acquisition costs, purchasing accounts, and invoice/credit evidence. |
| Minimalist design | Four task-based views; priority purchasing review queue; invoice and methodology details open when needed. |
| Minimize memory load | Retained cross-view filters and per-view searches; selected item/account and package conversion shown during savings entry. |
| Informative feedback | Import staging counts and totals, blocking issue summaries, completion notices, and updated evidence/review states. |
| Flexibility and efficiency | Search/sort/filter, remembered comfortable/compact row spacing, slash to search, and question mark for the review guide. |
| Good error messages | Specific field/control/amount errors, recovery instructions, and sample files; ledger stays unchanged after blocked imports. |
| Prevent errors | Preview before apply; account, date, pack, sign, duplicate, envelope, and total checks; targets below baselines; one initiative per scope. |
| Clear closure | Import completion notice and persistent activity entry; saved review snapshot and updated review status; export confirmation. |
| Reversible actions | Single-step undo for import, initiative changes, reviews, and reset; cancel dialogs before applying changes. |
| Users' language | Acquisition cost, purchasing account, invoice, credit, package, and named vial/bag/tablet/syringe units. |
| Users in control | File preview/apply/cancel, optional density controls, deliberate reviews, no automatic orders, and no live account credentials collected. |
| Help and documentation | Contextual unit and formula explanations, task-oriented review guide, shortcuts, sample downloads, and adapter boundaries. |

Primary guideline links supplied by the user: https://sbmi.uth.edu/nccd/ehrusability/design/guidelines/Principles/consistency.htm and the associated visibility, match, minimal, memory, feedback, error, prevention, closure, undo, language, control, and help pages. The review notes facility lets the pharmacy director record where the interface still differs from daily practice.

## Tactile black-and-mint visual update

The user’s visual reference is applied to the existing operational dashboard: black page ground, locally served EB Garamond display type and Host Grotesk reading type, rounded raised cards, inset fields, and neutral pill controls. Mint carries purchasing-chart emphasis, observed savings, active navigation, and personal priority stickers. All font files are bundled with their SIL Open Font License notices under `dist/fonts/`; there is no font-CDN runtime request.

The separate Sticker box supplies six original SVG paper designs: mint star, orange burst, lightning, heart, flower, and folded note. Drag a design out onto any workspace area, then drag the placed sticker again to reposition it. Source designs stay in the box for reuse. Returning a placed sticker to the box removes it. Click a sticker for Rotate, Remove, and Done controls. Hide/Show can temporarily clear the view without deleting stickers.

Positions, rotation, page, and optional task anchor are stored in the browser as `state.stickers`. Free stickers stay on their page. Task stickers follow their item or initiative through filtering, sorting, and responsive layout. If a task appears twice in a view, the stored region preserves the intended queue or table position. A sticker attached to a purchasing or savings task marks that task important; free decorations do not. Removing the final sticker from a task clears its priority flag. Earlier personal star flags migrate to movable star stickers. No financial calculation or finance review is changed by stickers.

Keyboard alternative: choose a design, select a destination, and press Place sticker. Focus a placed sticker and use arrow keys to move it, Shift+arrows for larger movement, Enter for controls, Delete to remove, and Escape to cancel. The box also includes Undo for the last change. Pointer dragging includes a lifted-paper ghost, target highlighting, and edge scrolling. Reduced-motion CSS retains direct movement with static paper styling. Print output omits the stickers and box. No Framer code or runtime is installed.

## WAC / GPO / 340B account mix

Account mix is the fourth analysis section. Explicit sample account mappings classify WAC, GPO, 340B, Other, and Unmapped. The community standard account is Other; account-name suffixes never establish classification. The original 99-line dataset is extended with 62 synthetic lines for four WAC/340B accounts, including two signed credit lines. Fresh data includes the extension; saved datasets receive an idempotent additive migration that preserves initiatives, notes, stickers, and existing GPO review evidence. Conflicts block the extension without partially changing records.

Type cards show net spend and share of positive invoice spend; Other and Unmapped are retained in the ledger reconciliation. Quantity share is computed only within the same supplier item and location with a consistent package/unit mapping. Positive base units are used for shares and price references; signed credits stay in net spend. No combined unit-utilization measure is made across different drugs.

A mix finding opens both periods and complete invoices. It may link as supporting evidence to an existing initiative on its WAC origin account, preserving baseline, target, status, and review. Otherwise, a scenario uses a lower observed GPO/340B reference rate and a user-editable assumed quantity, capped at current-window WAC purchased units. The default quantity is an explicitly labeled 25% assumption. Rounded monthly units drive its forecast. Account eligibility, contract availability, inventory movement, and operational feasibility are unverified.

New cross-account scenarios have measurementMode account-mix-planning, remain Proposed, and claim zero measured/reviewed savings. The measurement layer also enforces zero if an inconsistent status is supplied. A subsequent explicit reconciliation can switch a scenario to account-mix-reconciled. Purchasing observations do not establish account eligibility or prove a physical inventory transfer. View source mix finding restores the captured dates and location and clears the single-account filter so reference accounts remain visible. Scope uniqueness prevents another initiative for the same WAC item/account/location.

Account mix CSV export includes all type totals, per-item base-unit quantities, WAC shares and percentage-point changes. Savings CSV exports retain the linked source and scenario assumptions. Account mix has View HTML and a static seed-data preview at sections/account-mix.html.

## New-product review and drug hierarchy

New product review groups the current-window positive purchases by canonical synthetic NDC, facility, and account. Earlier history across **all accounts** distinguishes New to facility, New to account, and Absent in prior window; history at other facilities is indicated separately. Credits alone do not create alerts. Account filters limit current candidates while preserving earlier cross-account evidence. Missing or conflicting catalog mappings enter Mapping review.

The 14-record catalog uses DEMO-NDC identifiers, illustrative generic/brand/class/subclass labels, supplier items, package size, base unit, and provenance. Validation checks required metadata, unique supplier mappings, NDC conflicts, and invoice unit consistency. These are internal sample checks, not FDA validation, licensed therapeutic classification, or clinical interchangeability. Production needs an authorized reference source and data stewardship. Drug hierarchy cascades class, subclass, generic, and brand, with search and matching invoice history.

Purchasing reviews save an owner, local status, note, and evidence snapshot. Evidence changes mark them stale. Create proposed initiative retains the source finding; its suggested 10% target is an editable planning assumption. Existing scoped initiatives can link the finding without changing their financial assumptions.

## Reconciled account mix savings

Open the sample Cefazolin WAC initiative and choose Reconcile later purchases. Review a baseline window and a later window after the effective date, select a mapped GPO/340B destination, and confirm shifted base units. Normalized source reduction, destination growth, and destination net units cap the whole-unit claim. Same product, supplier, location, and package/unit mapping are required. Sample reviewer, eligibility reference, movement reference, and note are required; these editable records are not authenticated eligibility or finance approvals.

Confirmed units receive a uniform share of the destination invoice/credit pool. Measured savings = fixed source baseline cost times signed allocated units minus allocated destination net spend. The identical share applies to signed credits. Destination allocations are excluded from other same-account price savings to prevent double counting. Overlapping claims are blocked. Changes to relevant source/destination evidence, baseline, dates, mappings, or scope invalidate the snapshot, zero its measurement, and release its reservation until reconciled again. Separate finance-review snapshots retain their evidence checks.

The January 2027 example supports a maximum 250 Cefazolin units for WAC to GPO. Confirming 200 yields $436.80 baseline cost, $360.00 allocated cost, and $76.80 measured sample savings. The existing GPO initiative retains $563.20 on unallocated purchasing, for $640.00 total Hospital pharmacy savings. No real purchasing transfer or savings is asserted. See WORKFLOW_REVIEW.md for the review path.

## Repository

Private project source: https://github.com/Kibcochran93/ozarks-pharmacy-insights-poc

The published Site and GitHub use separate source histories. Deployment snapshots are synchronized by exact tracked file contents, with no live credentials or real purchasing data committed.
