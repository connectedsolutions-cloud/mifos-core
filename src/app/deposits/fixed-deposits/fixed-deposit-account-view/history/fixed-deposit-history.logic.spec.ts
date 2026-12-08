import { evidenceRoute } from './fixed-deposit-history.logic';
import { HistoryEvidence } from './fixed-deposit-history.service';

describe('Fixed-deposit history evidence navigation', () => {
  const e = (kind: string, id = '105'): HistoryEvidence => ({
    kind,
    id,
    status: 'available',
    accountId: 7,
    clientId: 3,
    details: {}
  });
  it('opens the exact native fixed-deposit transaction without a savings general suffix', () => {
    expect(evidenceRoute(e('transaction'))).toEqual([
      '/clients',
      '3',
      'fixed-deposits-accounts',
      '7',
      'transactions',
      '105'
    ]);
  });
  it('uses the actual nested transfer module route', () => {
    expect(evidenceRoute(e('transfer'))).toEqual([
      '/clients',
      '3',
      'fixed-deposits-accounts',
      '7',
      'transactions',
      'account-transfers',
      'account-transfers',
      '105'
    ]);
  });
  it('routes exact VISTA counterparts to their own savings account and persisted GL groups as strings', () => {
    expect(evidenceRoute({ ...e('savings_transaction'), accountId: 9 })).toEqual([
      '/clients',
      '3',
      'savings-accounts',
      '9',
      'transactions',
      '105',
      'general'
    ]);
    expect(evidenceRoute(e('journal', 'actual-counter-group'))).toEqual([
      '/accounting',
      'journal-entries',
      'transactions',
      'view',
      'actual-counter-group'
    ]);
  });
  it('keeps renewals in fixed deposits and renders inline evidence rather than guessing general-page links', () => {
    expect(evidenceRoute({ ...e('fixed_deposit_account', '8'), accountId: 8 })).toEqual([
      '/clients',
      '3',
      'fixed-deposits-accounts',
      '8',
      'general'
    ]);
    expect(evidenceRoute(e('cashier'))).toBeNull();
    expect(evidenceRoute(e('treasury'))).toBeNull();
    expect(evidenceRoute({ ...e('transaction'), status: 'restricted' })).toBeNull();
  });
});
