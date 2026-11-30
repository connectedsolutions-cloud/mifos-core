# Loan detail navigation: before and after

## Scope

The loan detail screen groups existing content into eight destinations:
**Resumen → Historial → Calendario → Detalles de la cuenta → Balloon payment →
Cargos e ingresos → Expediente → Gestión**.

This changes presentation and navigation. Existing subsection components,
transaction tables, exports, financial actions, action permissions, data
resolvers and financial rules remain in place. Every former tab has an explicit
home. Source routes stay flat under the loan ID so existing component route
ancestry, bookmarked URLs, action links, browser history and reloads keep working.

The approved review confirms that Transacciones belongs at the second level
under Historial: accounting users primarily work from reports. Existing read
and action permission granularity is retained per subsection. A denied
subsection stays discoverable and displays the standard access template,
«No tienes acceso a esta información», while authorized siblings stay usable.

## Before

The screen defined 20 fixed tab links, with product/status conditions, followed
by one tab for every registered and authorized datatable. The example used for
planning displayed 14 fixed tabs plus the legacy timeline and mora terms
datatables. Payment-global management was mounted before the tab bar on every
loan route; refinancing was also mounted there for top-up loans.

## Mapping

| Previous location                                                                     | New destination / subsection                   | Existing route retained                          |
| ------------------------------------------------------------------------------------- | ---------------------------------------------- | ------------------------------------------------ |
| General: financial summary and performance                                            | Resumen                                        | `general`                                        |
| General: staff, purpose, dates, identifiers, amounts and pre-disbursement information | Detalles / Identidad, propósito y responsables | `identity` (new route using GeneralTabComponent) |
| Vista historial crédito                                                               | Historial / Cronología                         | `history`                                        |
| Transacciones, including filters, export, receipts, journals and actions              | Historial / Transacciones                      | `transactions`, `transactions/export`            |
| Etiquetas de morosidad, installment tags and pause/resume actions                     | Historial / Morosidad                          | `delinquencytags`                                |
| Calendario de pagos                                                                   | Calendario / Plan vigente                      | `repayment-schedule`                             |
| Calendario original                                                                   | Calendario / Calendario original               | `original-schedule`                              |
| Detalles de la cuenta                                                                 | Detalles / Condiciones y fechas                | `accountdetail`                                  |
| credesal_loan_mora_terms                                                              | Detalles / Condiciones de mora                 | `datatables/credesal_loan_mora_terms`            |
| credesal_loan_legacy_timeline                                                         | Detalles / Origen Arissto                      | `datatables/credesal_loan_legacy_timeline`       |
| Variaciones de condiciones, including existing interest-pause content                 | Detalles / Variaciones de condiciones          | `term-variations`                                |
| Reprogramaciones de créditos and approval actions                                     | Detalles / Reprogramaciones de créditos        | `loan-reschedules`                               |
| Garantías and add action                                                              | Detalles / Garantías                           | `loan-collateral`                                |
| Tramos, disbursements and installment amount variations                               | Detalles / Tramos                              | `loan-tranche-details`                           |
| Tasas flotantes                                                                       | Detalles / Tasas flotantes                     | `floating-interest-rates`                        |
| Persistent payment-global panel                                                       | Pago Balloon CxC                               | `balloons` (new)                                 |
| Comisiones and penalties, including existing actions                                  | Cargos e ingresos / Comisiones                 | `charges`                                        |
| Cargos por mora                                                                       | Cargos e ingresos / Cargos por mora            | `overdue-charges`                                |
| Ingresos diferidos                                                                    | Cargos e ingresos / Ingresos diferidos         | `deferred-income`                                |
| Buy down fees                                                                         | Cargos e ingresos / Buy down fees              | `buy-down-fees`                                  |
| Documentos de crédito                                                                 | Expediente / Documentos de crédito             | `loan-documents`                                 |
| Notas                                                                                 | Expediente / Notas                             | `notes`                                          |
| Instrucción permanente                                                                | Gestión / Instrucciones de cobro               | `standing-instruction`                           |
| Persistent refinancing panel                                                          | Gestión / Refinanciamiento                     | `refinancing` (new)                              |
| Propietario de activos externos, transfers and actions                                | Gestión / Propietario de activos externos      | `external-asset-owner`                           |
| Other registered datatables                                                           | Gestión / existing table name                  | `datatables/:datatableName`                      |

Staff assignment remains excluded from the raw datatable menu because its
existing controls now live under Identidad, propósito y responsables. Summary
keeps the existing pre-disbursement information when no financial summary
exists, so pending accounts still have a useful entry screen.

## Layout and conditional content

Primary navigation wraps rather than hiding destinations behind horizontal
scroll arrows. Groups with multiple applicable sections have a visible section
list beside the content; below 960px it wraps above the content. Tables can
scroll inside the content region. Native links support keyboard focus, direct
links, browser navigation and aria-current identification.

Original product and lifecycle visibility conditions remain: active-only
delinquency/asset ownership, closed/active/overpaid rescheduling, original plan,
multiple disbursements, floating rates, deferred income, buy down fees and
top-up refinancing. Empty arrays retain the previous truthy-array visibility
behavior. A group with no applicable sections is omitted; lack of a read
permission does not remove an otherwise applicable subsection from its group.

Payment-global preparation, review, validation, cancellation, rejection,
repayments, exports and reversal remain in the existing LoanBalloonsComponent,
mounted only in the new tab. Its applied event still calls the parent's
existing balance refresh. Refinancing uses the existing component only in its
new subsection. Header identity, status, simulation and account actions remain
unchanged. The existing account-status history section is retained intact.

Account terms now have headings for payment terms, dates/term, interest,
grace/delinquency configuration, refinancing evidence, accounting/income and
recalculation/variable installments. Accounting and recalculation are
expandable. All original rows, bindings, predicates and links remain; no
financial field is removed or recalculated. The mora and legacy datatables
retain their generic forms and field names, with readable navigation labels.

## Permissions

Existing action-level directives remain in the subsection components. The
existing navigation read rules for `READ_LOANNOTE` and `READ_<datatableName>`
now also protect direct navigation: an earlier canMatch route renders the
access template without running the data route's resolver. Exact permission,
ALL_FUNCTIONS and ALL_FUNCTIONS_READ use the same semantics as the existing
permission directive. Read-all never grants write operations. API authorization
continues to enforce access; this change adds no permissions or role changes.

## Implementation

- `navigation/loan-navigation.model.ts`: ordered groups, source visibility
  conditions, permission metadata and route ownership.
- `navigation/loan-navigation.component.*`: primary/secondary navigation and
  the existing router outlet and operational components.
- `navigation/loan-section-access.component.ts`: denied content and resolver
  protection; empty route anchors for existing operational components.
- `loans-routing.module.ts`: retains original routes/resolvers, adds identity,
  balloons and refinancing, and denied-route alternatives.
- `general-tab`: displays existing summary and detail sections in their new
  homes; only loads staff options on the detail view.
- `account-details`: regrouped existing rows with visual hierarchy.
- `en-US.json` and `es-MX.json`: navigation and access-template translations.

## Verification

Focused model tests cover preservation of every original route, eight-group
order, conditional features, nested export ownership and exact read grants.
Router tests exercise direct denied note/datatable navigation, confirm the data
resolver is not called, verify an authorized sibling remains accessible and
check READ_LOANNOTE, ALL_FUNCTIONS_READ and ALL_FUNCTIONS behavior.

Runtime review uses the local app on port 4200. Verify all primary destinations,
staff/detail relocation, transaction filters/export control, mora and legacy
datatables, payment-global operations and browser back/reload. Inspect narrow
layout without submitting financial actions. These read-only checks do not
claim execution of payments, approvals or reversals, nor production deployment.

Durable verification and commit linkage: work reference **MIFOS-LOAN-NAV-001**
in the project change tracker.

## Recorded validation outcome

The local working checkout passed the Angular development build and all 11
navigation/history tests (4 suites). Scoped ESLint, SCSS checks and formatting
were also run. The read-only browser review reached all eight destinations,
confirmed the transaction table, both datatables, relocated staff controls and
balloon operation details, exercised Back/reload and checked primary-menu
wrapping at a narrow viewport. The existing application shell still has its
own minimum-width behavior; this change does not redesign that shell.

The clean-checkout dependency is resolved by commit
`33f3565769eb3ff62c7d961baeb7c3d2908d6a29`, which adds
`LoansService.getAccountStatusHistory`. An independent check of a fresh Git
archive at that commit, excluding all unrelated working-tree edits, passed
Angular typechecking (`ngc --noEmit`), all 11 navigation/history tests in four
suites, and the Angular development build. The build used Node 22 with an 8 GB
heap and two build workers; a first restricted invocation terminated without a
compiler diagnostic, and the normal local-access retry passed.

The earlier failed isolated check remains in the project tracker as historical
evidence. `MIFOS-LOAN-NAV-001-CLEAN-CHECKOUT` now has a passing attempt against
the committed-source context; no local navigation verification remains pending.
These checks do not assert a push, production deployment or release.
