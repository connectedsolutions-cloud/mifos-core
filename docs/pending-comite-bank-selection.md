# Comité pending withdrawal: source bank selection

The `transferencia_cheque_boveda` step selects a Treasury bank-account master entry, not the receiving vault GL. The receiving vault uses financial activity 101. Follow the shared vault consolidation contract in `fineract-core/tools/arissto-sync/migration-services/chart-of-accounts/README.md`; never copy tenant-specific numeric GL IDs across tenants.

The pending form loads the active Treasury picker only for unfinished bank-withdrawal steps. It filters accounts to the committee currency, restores a saved valid account, or selects the only eligible account. With multiple accounts it requires an operator choice. The actual selected bank ID is submitted in `treasuryBankAccountId`; server validation remains authoritative.

Loading, failed-load and empty states are distinct. Failed loads can be retried; an empty list links to Treasury configuration and supports reloading. Reload requests bypass stale cached picker responses. Completion is disabled and its handler guarded until an eligible account is selected. Cancellation remains available. Spanish and English guidance explains source bank selection and defaults.

The bank field is placed with the transfer information above the action buttons and wraps within the card. Regression tests cover single/multiple/saved/invalid accounts, currency and active filtering, empty/error/loading states, retry and asynchronous currency resolution. Local runtime configuration and evidence live in the durable tracker under `loan-disbursal-gl-trace-alignment`; configuration is not a schema migration or a financial transfer.
