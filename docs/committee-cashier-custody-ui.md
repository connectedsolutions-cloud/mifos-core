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

### C01 correction · read-only native disbursal amounts

The native loan-detail disbursal form now distinguishes approved principal from physical cash. For loan544 it shows read-only principal500.00, withheld charges/tax19.78, and server netcash480.22. The available amount with over-application is explicitly labeled available principal. The native command submits the fixed approved template principal; it does not submit net cash as principal or subtract deductions a second time. Date, payment method, reference and notes remain operational inputs. Missing/invalid server net remains unavailable; no principal-based cash guess is made.

Verified in the local browser: principal and net fields have readonly attributes and the exact544 amounts. Seven form regressions pass, including fixed-principal submission, tax-inclusive net/zero/missing values and existing refinance-retention behavior. Angular compilation and ESLint pass (existing unused-component warning remains). No actual disbursal or GL mutation was executed during this change; C01 payout acceptance remains pending.

### C01 refinement · net cash is the visual priority

The disbursal form now has a dedicated middle summary using the existing cashier blue surface (#e8f2fa/#0b4f80),24px padding and a40px net amount. Loan544 prominently reads USD480.22. Principal500.00, retained charges/tax19.78 and available principal500.00 are secondary read-only definition rows, replacing the competing amount inputs. The summary is a labeled accessible region with polite updates, tabular numerals and a narrow-screen16px spacing rule; invalid/missing net retains its unavailable state. No calculation or native submission behavior changed.

Local browser screenshot and computed styles verified the hierarchy,24px spacing, correct amounts and no overflow. Angular compilation passed with its existing unused-component warning; scoped design scan reported no findings and SCSS lint passed. C01 financial payout is still pending; no disbursal or GL mutation occurred.

### Delivered correction · payment method and exact cash-payout ownership

Cash disbursal now records the native transaction ID against its proved comité funding allocation before the journal poster runs. Migration0456 creates the prospective-only ownership relation, with unique transaction ownership and foreign keys. No historical rows or GL are backfilled. Cash payment, original full principal/net allocation, completed preparation/custody/clearing, funding movement, receiving cashier and receipt are required; a mismatch fails atomically.

The native journal poster suppresses repeated origination accounting only for an explicitly linked cash disbursal. It still posts ordinary cash loans, bank-transfer loans (including comité-approved transfers without cashier funding), repayments and accruals normally. Payment methods marked noncash do not acquire this ownership. Exact IDs survive native undo/re-disbursal history rather than being replaced. The native loan lifecycle and principal remain native; the funded net amount is retained after payout. Existing comité journals remain unchanged and operational cash out is still the net allocation once.

Native undo can recognize intentional absence of native payout GL only for explicit cash-payout ownership; ordinary missing accounting remains blocked. Real derived interest entries are still included normally. Recovery receipt reconciliation and operational recovery/native-undo cash counting retain their independent runtime requirements; this forward correction does not establish those passes.

UI: loan history displays the exact native cash disbursal IDs covered by comité accounting, with English/Spanish labels. The disbursal form remains read-only for principal/net amounts and continues submitting approved principal.

Acceptance remains pending deployment/startup with0456 and fresh accounting evidence. Loan544's original duplicate journal is preserved and is not silently repaired. Loan545 may be used for a first post-fix payout only after the new backend/migration is verified; a clean full two-loan C01 must still be proven before completion. Bank-transfer bank/office/payment GL mappings and actual native bank postings require a separate case; delegation to the normal native poster is code regression evidence only.

### Delivered flow alignment · configured disbursal payment method

The loan's configured disbursal payment method is the authoritative routing and display value. The native template exposes its ID; the form preselects and displays its name read-only and submits that exact ID. The backend rejects a different or missing method. Cash uses the cash-delivery heading; transfers/cheques use a neutral net-disbursal heading with the exact configured method name. Principal remains fixed and deductions/net remain the server quote. Missing configuration blocks submission rather than assuming cash.

The cashier pending-disbursal table now has a payment-method flag (Cash, Transfer/cheque, or missing configuration), exact method name, and method-name search. The net amount column and explanation are neutral so noncash loans are not presented as physical cashier cash.

The comité detail response provides a selected-loan overview, deduplicated across participant votes and grouped by currency: loan count, total net amount, cash amount, transfer/cheque amount, unknown-method count and missing-amount count. Before preparation, cash quotes use the existing read-only native/available-at-cashier charge and tax calculators; an existing owned funding allocation supplies the stable amount after preparation/payout. Historical preparation without owned net provenance is marked incomplete instead of guessed. Summary remains selected session scope, not proof of client payout. Mixed currencies are displayed separately and cannot be combined into one cash-funding workflow.

The existing funding pending-flow IDs are exposed on comité detail. Once any matching flow exists, including a completed/canceled flow, the create button is replaced with links to those flows. Multiple existing historical flows are exposed rather than silently consolidated. Creation is serialized with a database row lock on the comité session, then checks existing references before creating anything. Only approved/prepared cash loans in a single currency can create the bank→vault→cashier flow. Bank transfer/cheque loans are excluded from its funding amount and custody posting list. No new pending item is created by merely opening a comité.

UI additions are bilingual. Code checks cover configured command identity, cash/noncash widget labels, cashier flag/search, deduplicated currency/method totals, frozen amounts, unknown/historical data, duplicate existing flows, and noncash-only rejection. A read-only local SQL check confirms comité19 links to existing completedflow6 and loans544/545 are configured Cash Payment. The running backend was observed without the new response fields; reload/start the committed backend before full screen and financial acceptance. No new financial movement, pending item, loan payout or repair of544 was performed. C01 remains open.
