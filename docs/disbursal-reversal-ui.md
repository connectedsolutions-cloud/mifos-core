# Disbursal and committee funding reversal UI

The approved cross-stack requirement is [the project plan](../../docs/DISBURSAL_REVERSAL_ALIGNMENT_PLAN.md). The two entry points remain independent. Existing comité postings and native forward disbursement are preserved.

## Delivered surfaces

- Loan action menu: **Revertir fondos otorgamiento / Reverse committee funds**, ahead of native undo in menu order when an Approved (`waitingForDisbursal`) loan has server-owned `READY_AT_CASHIER` provenance. Preparation alone, active native disbursal, missing provenance or a reversed allocation does not create this action. Dedicated permission: `REVERSECOMMITTEEFUNDING_LOAN`.
- Independent committee review: original per-loan journal accounts/offices/dates/stages, original transaction links and voucher references where supplied; editable reversal date; mandatory VAULT or BANK destination; receiving bank picker for BANK; custody receipt reference, confirmed actual receipt, bank reference for BANK and required reason. Reuses Treasury's bank picker. A stable external ID is reused on in-page retries. Legacy preparations are manual-first and are never enabled by inferred ownership.
- Native **Deshacer desembolso** and **Deshacer último desembolso**: dated server preview and journal links, manifest fingerprint, editable business-date default, required reason and ordinary cash/bank recovery confirmation/reference. Confirmation reuses the native contra; it does not post a second receipt. Existing refinance recovery review stays in place. Last-tranche submit checks its own `DISBURSALLASTUNDO_LOAN` permission.
- Loan detail: operational readiness shown separately from native status, committee session and completed reversal destination/date/receipt/bank/journal/voucher traces.
- Loan history: a distinct server-owned committee-funding record with preparation/ready/reversal dates and completed financial reference; native status history is retained.
- Tasks → Loan Disbursal: readiness column, exact server filter (`committeeFundingReadiness`) and local CSV export with separate native-status and readiness columns. The existing list's 1,000-row limit still applies; the CSV exports loaded rows after text filtering. Client/group account summary lists are not projected by this change and do not display a misleading empty readiness column.
- English and both maintained Spanish translations include action names, destinations, readiness, stage labels and actionable blockers. Unknown blocker codes use a readable generic prerequisite message.

## Guard and refresh behavior

Server eligibility is authoritative. Menu visibility is narrower than Approved status alone. Both financial commands remain disabled while loading, on preview failure or invalid inputs. Native date changes invalidate the previous manifest immediately; late responses for earlier dates are ignored. Reversal dates default from the business date using locale-independent ISO formatting. The server revalidates closures, cutoff, entry dates, ownership, status and concurrent changes.

A successful command returns to general details with the existing `loanRefresh` signal. A failed command reloads the review; no UI assumes financial completion. Committee reversal requires the actual receiving destination; there is no retain-at-cashier option. Recovery and receipt references are distinct from journal business numbers, vouchers and retry IDs.

## Validation and limits

Focused tests cover funded/Approved menu eligibility, legacy hiding, vault and bank requirements, custody confirmation, chosen-date guards, native and last-tranche command separation, refinance recovery guard, stale preview response rejection, failed preview, CSV escaping and locale-safe dates. TypeScript and Angular template compilation are run against the working tree. Test commands and results are reported to the root implementation and retained in tracker evidence.

These checks do not establish deployed behavior, posted GL correctness or physical custody. Runtime scenario evidence (including actual account/office postings, after-COB accruals, multi-tranche effects, bank recovery and two-loan batch isolation) remains required in tracker requirements 55–63. No real financial command or deployed screenshot is claimed by this UI work.
