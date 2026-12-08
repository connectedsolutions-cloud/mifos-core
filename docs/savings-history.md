# Savings History tab

Implements individual savings in the [global history plan](../../docs/ACCOUNT_HISTORY_VIEWERS_PLAN.md), using the [backend read contract](../../fineract-core/docs/project/savings-history.md).

## Navigation and behavior

`/clients/:clientId/savings-accounts/:savingAccountId/history` sits beside General. It is offered for individual VISTA/savings, including accounts that are no longer Active. Existing non-history action/tab eligibility stays in place. The backend also enforces the exclusion of group savings/GSIM and other deposit families.

The list groups by calendar month, selects an event into a supporting-record panel, and pages/filter reads through the backend. Routine daily accruals start hidden; `Show accruals / Mostrar devengamientos` reveals expandable monthly groups and daily records. Interest posting/capitalization, payouts and reversals remain visible. Filters affect displayed rows, not account balances or accrued totals.

Query parameters preserve browser-back/deep-link state: `event`, `accruals=1`, `category`, `fromDate`, `toDate`, `offset`, `limit`. A selected hidden accrual opens without forcing other accruals into the list. Selecting another event on the same page reuses a completed page response; Refresh invalidates it. Requests cancel on selection/account changes. Errors/restrictions have explicit messages and retry paths; unknown event types remain identifiable.

Exact transaction, internal-transfer, charge and journal-group destinations reuse existing detail screens. Passbook links include `passbookId` and `eventId`, open archived/replaced books when requested and highlight the exact persisted event. A missing book/event never substitutes the currently active book. Cashier and bank movement evidence is read-only inline in the event panel, with recorded IDs and details. No financial actions are added to the History panel.

English, es-MX and es-CL strings include event/source labels, metadata and paginator controls. On narrower screens the panel follows the list; an explicit event selection focuses that panel. Keyboard buttons, visible focus states, labelled controls and live loading/error feedback use the incumbent Angular Material patterns.

## Validation and limits

Focused component, filter/navigation, HTTP-cache and archived-passbook tests live in `src/app/savings/savings-account-view/history/`. Angular application template compilation checks integration with the account shell. Desktop/mobile fixture rendering uses the actual AOT-compiled component, real translations and synthetic read-only HTTP responses; it does not demonstrate a deployed API or operational account.

Historical coverage limitations are displayed in the UI and detailed in the backend/global plan. Further account families and missing immutable transition capture remain planned. No deployment, tenant operation or accounting change is implied by the viewer implementation.
