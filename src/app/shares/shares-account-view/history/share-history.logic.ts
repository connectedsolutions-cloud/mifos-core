import { HistoryEvidence } from './share-history.service';

export function evidenceRoute(evidence: HistoryEvidence): string[] | null {
  if (evidence.status !== 'available') return null;
  const base = [
    '/clients',
    String(evidence.clientId),
    'shares-accounts',
    String(evidence.accountId)];
  switch (evidence.kind) {
    case 'account':
      return [
        ...base,
        'general'
      ];
    case 'share_transaction':
      return [
        ...base,
        'transactions',
        evidence.id
      ];
    case 'certificate':
      return [
        ...base,
        'certificates'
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
      return null; // Exact cashier/bank/charge/subledger records are rendered inline, like savings.
  }
}

export function evidenceParams(evidence: HistoryEvidence): Record<string, string> | null {
  return evidence.kind === 'certificate' ? { certificateId: evidence.id } : null;
}
