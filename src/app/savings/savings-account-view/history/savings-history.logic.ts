import { HistoryEvidence, HistoryQuery, SavingsHistoryEvent } from './savings-history.service';
import { ParamMap } from '@angular/router';

export function historyQuery(params: ParamMap): HistoryQuery {
  const offset = Number(params.get('offset') || 0);
  const limit = Number(params.get('limit') || 30);
  return {
    includeAccruals: params.get('accruals') === '1',
    category: params.get('category') || 'all',
    fromDate: params.get('fromDate') || '',
    toDate: params.get('toDate') || '',
    offset: Number.isSafeInteger(offset) && offset >= 0 ? offset : 0,
    limit: [
      30,
      50,
      100
    ].includes(limit) ? limit : 30
  };
}

export function historyMonths(
  events: SavingsHistoryEvent[],
  locale: string
): { label: string; events: SavingsHistoryEvent[]; accruals: SavingsHistoryEvent[] }[] {
  const groups = new Map<string, SavingsHistoryEvent[]>();
  for (const event of events) {
    const key = event.date.slice(0, 7);
    groups.set(key, [
      ...(groups.get(key) || []),
      event
    ]);
  }
  return [...groups.entries()].map(
    ([
      key,
      rows
    ]) => ({
      label: new Intl.DateTimeFormat(locale || 'en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
        new Date(`${key}-01T12:00:00Z`)
      ),
      events: rows.filter((event) => !event.routineAccrual),
      accruals: rows.filter((event) => event.routineAccrual)
    })
  );
}

export function evidenceRoute(evidence: HistoryEvidence): string[] | null {
  const base = [
    '/clients',
    String(evidence.clientId),
    'savings-accounts',
    String(evidence.accountId)];
  switch (evidence.kind) {
    case 'transaction':
      return [
        ...base,
        'transactions',
        evidence.id,
        'general'
      ];
    case 'transfer':
      return [
        ...base,
        'transfer-funds',
        'account-transfers',
        evidence.id
      ];
    case 'charge':
      return [
        ...base,
        'charges',
        evidence.id
      ];
    case 'passbook':
      return [
        ...base,
        'passbooks'
      ];
    case 'account':
      return [
        ...base,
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
      return null;
  }
}
