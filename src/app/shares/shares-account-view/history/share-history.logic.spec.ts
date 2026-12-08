import { evidenceRoute, evidenceParams } from './share-history.logic';
import { HistoryEvidence } from './share-history.service';

describe('Share history supporting record routes', () => {
  const evidence = (kind: string, id = '17', accountId = 9): HistoryEvidence => ({
    kind,
    id,
    status: 'available',
    accountId,
    clientId: 3,
    details: {}
  });

  it('uses exact persisted journal group identifiers rather than a guessed SH prefix', () => {
    expect(evidenceRoute(evidence('journal', 'actual-counter-group'))).toEqual([
      '/accounting',
      'journal-entries',
      'transactions',
      'view',
      'actual-counter-group'
    ]);
  });

  it('opens share transactions and counterpart savings with their own account identities', () => {
    expect(evidenceRoute(evidence('share_transaction'))).toEqual([
      '/clients',
      '3',
      'shares-accounts',
      '9',
      'transactions',
      '17'
    ]);
    expect(evidenceRoute(evidence('savings_transaction', '51', 90))).toEqual([
      '/clients',
      '3',
      'savings-accounts',
      '90',
      'transactions',
      '51',
      'general'
    ]);
  });

  it('selects the exact certificate and renders custody/subledger evidence inline instead of generic-list links', () => {
    expect(evidenceParams(evidence('certificate'))).toEqual({ certificateId: '17' });
    expect(evidenceRoute(evidence('certificate'))).toEqual([
      '/clients',
      '3',
      'shares-accounts',
      '9',
      'certificates'
    ]);
    for (const kind of [
      'cashier',
      'treasury',
      'settlement',
      'dividend',
      'payment',
      'charge'
    ]) expect(evidenceRoute(evidence(kind))).toBeNull();
    expect(evidenceRoute({ ...evidence('journal'), status: 'restricted' })).toBeNull();
  });
});
