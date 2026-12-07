import { convertToParamMap } from '@angular/router';
import { evidenceRoute, historyMonths, historyQuery } from './savings-history.logic';
import { HistoryEvidence, SavingsHistoryEvent } from './savings-history.service';

describe('Savings history navigation and filters', () => {
  it('defaults to hidden accruals and normalizes invalid pagination without swallowing a selected event', () => {
    expect(historyQuery(convertToParamMap({ offset: '-10', limit: '999', event: 'transaction:7' }))).toEqual({
      includeAccruals: false,
      category: 'all',
      fromDate: '',
      toDate: '',
      offset: 0,
      limit: 30
    });
    expect(historyQuery(convertToParamMap({ accruals: '1', offset: '50', limit: '50' })).includeAccruals).toBe(true);
  });

  it('uses exact journal group and savings/transfer identifiers without constructing journal prefixes', () => {
    const item: HistoryEvidence = {
      kind: 'journal',
      id: 'native-reversal-group',
      accountId: 9,
      clientId: 3,
      status: 'available',
      details: {}
    };
    expect(evidenceRoute(item)).toEqual([
      '/accounting',
      'journal-entries',
      'transactions',
      'view',
      'native-reversal-group'
    ]);
    expect(evidenceRoute({ ...item, kind: 'transfer', id: '82' })).toEqual([
      '/clients',
      '3',
      'savings-accounts',
      '9',
      'transfer-funds',
      'account-transfers',
      '82'
    ]);
    expect(evidenceRoute({ ...item, kind: 'treasury' })).toBeNull();
  });

  it('groups server-ordered calendar events without shifting month in local timezones', () => {
    const events = [
      { date: '2026-12-01' },
      { date: '2026-11-30' }] as SavingsHistoryEvent[];
    const groups = historyMonths(events, 'es-MX');
    expect(groups[0].label).toContain('diciembre');
    expect(groups[0].events).toEqual([events[0]]);
    expect(groups[1].label).toContain('noviembre');
  });
});
