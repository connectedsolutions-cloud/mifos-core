# Comité cashier receipt UI

Global plan: [disbursal reversal alignment](../../docs/DISBURSAL_REVERSAL_ALIGNMENT_PLAN.md).
Backend: [cashier custody](../../fineract-core/docs/committee-cashier-custody.md).

- The final comité pending step shows the net batch total and explains actual cash receipt versus withheld fees/tax.
- It fetches the authenticated user's active cashier session without cached state, displays teller/staff/session ID, and blocks completion while loading or missing. A retry control is available. Backend checks remain authoritative for office, date, open state, ambiguous assignment and receipt ownership.
- Loan history and committee-reversal review show receiving session, allocation transaction and any return transaction IDs. Missing receipt has a translated blocker.
- Existing cashier journal renders ALLOCATE as entry and SETTLE as exit, with committee/loan notes; its available-cash formula includes allocation minus settlement. Withheld fees are removed by the backend projection, preserving real separately collected cash fees.
- Maintained English and Spanish labels are included.

Checks:24 focused tests across FlowDetail, loan history, reversal review and service mapping (including12 FlowDetail tests); Angular app compilation; ESLint. Runtime visual and financial acceptance remains pending after backend migration/deployment; inspect both journal and summary, direction filters and loan/committee note search, history and reversal prerequisites. The backend receipt reference identifies the original operation; no new independent posting form is added.

### C01 correction · cashier disbursal list identifies loans and net cash

On December 3, 2026, the pending-disbursement API already included fresh loans544/545 with netDisbursalAmount480.22/672.32. The Mifos list hid their identity behind the shared client1046 reference and incorrectly fell back to gross principal when multi-disbursement details were absent.

The cashier list now shows loan account number, expected date and external reference, and searches partial/full loan account, loan ID, external reference and existing client fields. The amount is labeled **net cash to deliver**, using the server netDisbursalAmount including withheld tax. Valid zero remains zero. Missing/invalid net is shown as unavailable rather than replacing it with principal; complete pending net tranche details remain a legacy fallback. Ordinary pending loans have their own heading and explanation; refinancing cash retains a separate subsection when present. These are expected payouts, not evidence that the client already received cash. Native disbursal remains a separate action on the selected loan.

Browser verification on local default confirmed search544 returns000000544/$480.22; searchC01-R5 returns exactly544/$480.22 and545/$672.32. Five regression tests passed, plus Angular compilation (existing unused-component warning) and ESLint. No payout, GL change or financial mutation was executed for this UI correction. Full C01 still awaits native payout and its accounting/custody checks.
