# Comité cashier receipt UI

Global plan: [disbursal reversal alignment](../../docs/DISBURSAL_REVERSAL_ALIGNMENT_PLAN.md).
Backend: [cashier custody](../../fineract-core/docs/committee-cashier-custody.md).

- The final comité pending step shows the net batch total and explains actual cash receipt versus withheld fees/tax.
- It fetches the authenticated user's active cashier session without cached state, displays teller/staff/session ID, and blocks completion while loading or missing. A retry control is available. Backend checks remain authoritative for office, date, open state, ambiguous assignment and receipt ownership.
- Loan history and committee-reversal review show receiving session, allocation transaction and any return transaction IDs. Missing receipt has a translated blocker.
- Existing cashier journal renders ALLOCATE as entry and SETTLE as exit, with committee/loan notes; its available-cash formula includes allocation minus settlement. Withheld fees are removed by the backend projection, preserving real separately collected cash fees.
- Maintained English and Spanish labels are included.

Checks:24 focused tests across FlowDetail, loan history, reversal review and service mapping (including12 FlowDetail tests); Angular app compilation; ESLint. Runtime visual and financial acceptance remains pending after backend migration/deployment; inspect both journal and summary, direction filters and loan/committee note search, history and reversal prerequisites. The backend receipt reference identifies the original operation; no new independent posting form is added.
