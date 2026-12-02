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

## Recovery receipt and optional evidence extension

The native undo form includes an optional searchable picker limited to the selected loan’s dedicated recovery receipts dated on or before the reversal. It excludes outgoing disbursals, loan repayments and vault allocations. Pending cheques remain visible with their pending status and cannot be selected as cleared evidence. No optional proof is preselected or required. Selecting a proof is evidence metadata; it does not choose which accounting receipt is financially applied.

The preview displays automatic financial receipt allocations and the remaining recovery to confirm manually. Existing received CASH/BANK_TRANSFER amounts are reconciled by the server even when the optional picker is blank; the clearing bridge prevents a second asset increase. Manual recovery confirmation and its reference remain required under the native guard.

A shared receipt dialog is available from the cashier toolbar (CASH or CHEQUE), Treasury (BANK_TRANSFER), and the active loan menu (Record recovery transfer, prefilled loan). Search and select the loan before receiving funds; typing an account number alone does not establish ownership. Cash/cheque reception requires the current operator’s open cashier session. Bank transfers require a selected receiving bank. Date, positive amount, instrument, reference, reason, actual custody confirmation and stable retry ID are recorded through the dedicated `RECORDRECOVERYRECEIPT_LOAN` permission.

Received CASH/BANK_TRANSFER posts the real asset receipt against the institution-configured **Loan Disbursal Recovery Clearing** liability mapping (Financial activity 203). No account is silently defaulted and this form offers no arbitrary counter-account picker. Missing mapping blocks actual receipt posting. CHEQUE remains pending without available-cash accounting; actual clearance is handled by a separate confirmed bank receipt, not a fabricated cash increase. These are recovery receipts, not loan repayments.

Transactions and loan history show a separate recovery receipt list with date, amount, instrument, status, reference, receiving cashier/bank, applied/remaining amount and actual returned journal link where present. The UI never relabels a pending cheque as cleared. Cashier allocations, normal deposits and ordinary forward disbursal screens retain their own flows.

Additional tests cover loan/source/date scoping of selectable proof, pending-cheque disabling, optional evidence omission/selection, invalidating evidence on date changes, mandatory loan/session/bank identity, custody confirmation and chosen receipt dates. Validation of the committed candidate is performed in a clean HEAD-plus-feature checkout; runtime GL, custody and cheque-clearance evidence still belongs to the pending tracker scenario checks.
