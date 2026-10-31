# Refinancing operator flow

Implements the [shared requirement](../../docs/REFINANCING_SURPLUS_REPAYMENT.md) with the [backend accounting contract](../../fineract-core/docs/refinancing-accounting.md).

Both disbursement forms preserve standard payout/savings as the default and send retention only when explicitly selected. The cash form explains that remaining proceeds become payable and actual delivery is recorded separately.

The refinancing panel on the loan shows predecessor principal/interest/charge/penalty payoff components, retained payment, original cash entitlement, undelivered/delivered/returned amounts, cash movement reasons/references, reversal date and actionable blockers. Cash delivery/return requires the corresponding new permission, amount, business date and reason. Retry after an uncertain response retains the same external reference. A successful movement reloads status with cache busting.

The teller page has a separate, office-scoped refinance-cash list across origination dates. Existing client/name/loan search also filters it; rows open the loan operation. Paid, retained, savings, reversed and return-in-progress operations are excluded by the server. The list uses server operation order and displays origination date; it introduces no editable loan-list flag.

“Reverse refinance disbursement” opens the existing undo route with a required review. It shows affected old loans and cash recovery requirements and blocks submission while status is unavailable, cash/dependencies remain, or reason/date is missing. The same backend permission as normal disbursement undo applies. Legacy unknown ownership is shown explicitly and cannot be reversed by this flow.

After disbursement or undo, a navigation marker reruns the parent loan resolver with cache busting, refreshes loan status/actions and reloads the refinancing panel. Normal tab navigation retains that fresh parent data. English, Spanish-Mexico and Spanish-Chile labels are included.

Native loan summaries, repayment schedules, transactions and exports continue consuming the same native transactions and reversal flags; accounting search/reporting uses the linked native vouchers/journal numbers. No separate persistent editable retention boolean or speculative historical-loan adoption is added. Existing product accounting forms already expose short/long portfolio and interest-receivable mappings.

Verification: focused action/panel/navigation tests and Angular template compilation; backend API/database acceptance is linked above. Browser interaction and export rendering were not tested. Release the UI together with migration 0441 and the matching backend; older servers do not expose the operation endpoints.
