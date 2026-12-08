import { HistoryEvidence } from './recurring-deposit-history.service';

export function evidenceRoute(evidence: HistoryEvidence): string[] | null {
  if (evidence.status !== 'available') return null;
  const base = [
    '/clients',
    String(evidence.clientId),
    'recurring-deposits-accounts',
    String(evidence.accountId)];
  switch (evidence.kind) {
    case 'transaction':
    case 'recurring_deposit_transaction':
      return [
        ...base,
        'transactions',
        evidence.id
      ];
    case 'account':
    case 'terms':
    case 'recurring_deposit_account':
      return [
        ...base,
        'general'
      ];
    case 'fixed_deposit_transaction':
      return [
        '/clients',
        String(evidence.clientId),
        'fixed-deposits-accounts',
        String(evidence.accountId),
        'transactions',
        evidence.id
      ];
    case 'standing_instruction':
      return [
        ...base,
        'standing-instructions',
        evidence.id,
        'view'
      ];
    case 'transfer':
      return [
        ...base,
        'transfer-funds',
        'account-transfers',
        evidence.id
      ];
    case 'savings_transaction':
      return [
        '/clients',
        String(evidence.clientId),
        'savings-accounts',
        String(evidence.accountId),
        'transactions',
        evidence.id,
        'general'
      ];
    case 'journal':
      return [
        '/accounting',
        'journal-entries',
        'transactions',
        'view',
        evidence.id
      ];
    default:
      return null; // Custody, bank, tax and charge records are evidenced inline, as in savings and shares.
  }
}
