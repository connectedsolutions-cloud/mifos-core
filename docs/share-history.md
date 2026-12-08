# Share History tab

The History tab for common/preferred share accounts follows the existing [Savings History tab](savings-history.md) and the [global plan](../../docs/ACCOUNT_HISTORY_VIEWERS_PLAN.md). Its source is `src/app/shares/shares-account-view/history/`; its backend contract is [ShareHistoryReadService](../../fineract-core/docs/project/share-history.md).

## Navigation and behavior

`/clients/:clientId/shares-accounts/:shareAccountId/history` displays month-grouped events with the established savings stylesheet, filters, paging, coverage/source status, refresh, direct-event selection and supporting-record panel. Query parameters are `event`, `accruals=1`, `category`, `fromDate`, `toDate`, `offset`, `limit`. Daily contractual-yield accruals start hidden and expand within a month when enabled. Opening/exception/unverified entries remain visible. This is read-only and adds no financial actions.

`.../transactions/:transactionId` opens the exact retained share-transaction record using the same detail panel without the timeline/filter list. It can show inactive operations omitted by the old Transactions table. Supporting share transactions use this route; journal links use exact persisted group IDs; redemption/dividend/yield savings credits use their own account and transaction IDs. Certificates navigate to `.../certificates?certificateId=ID`; that tab validates selection against its account-local list, cancels stale detail requests and does not substitute another certificate when an ID is unavailable.

Cashier, bank, dividend, settlement, recorded payment and charge records appear as exact read-only inline supporting entries, as in savings; they do not link to a general unselected management page. Missing/restricted sources remain explicit. Unknown event types have a safe identifiable fallback. Inactive rows are marked separately from actual reversals. Amounts do not imply that approval itself collected cash.

English, es-MX and es-CL labels cover share-specific events and metadata. The savings month grouping and query parsing are reused; separate service/paginator labels keep the existing savings tab unchanged. Responsive detail focus, keyboard selection and error/retry behavior follow savings.

## Validation and remaining acceptance

Focused tests cover event/evidence routes, HTTP query/cache behavior, direct hidden accruals, restrictions/errors and account-local certificate deep links. Angular application and isolated AOT compilation check the actual route/component integration. Synthetic desktop/mobile rendering checks layout, accrual visibility, supporting GL/savings links, detail focus and the transaction-only route. Fixtures are not operational account data or proof that a deployed backend exposes the API. Matching-release runtime acceptance remains pending in the project tracker.
