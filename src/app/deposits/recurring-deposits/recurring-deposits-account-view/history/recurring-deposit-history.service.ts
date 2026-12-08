import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, shareReplay } from 'rxjs';

export interface RecurringDepositHistoryEvent {
  id: string;
  category: string;
  type: string;
  date: string;
  recordedAt: string | null;
  actor: string | null;
  amount: string | null;
  balance: string | null;
  direction: string;
  reversed: boolean;
  reversal: boolean;
  routineAccrual: boolean;
  transactionId: number | null;
  passbookId: number | null;
  details: Record<string, string>;
}

export interface HistorySource {
  name: string;
  status: string;
}

export interface HistoryEvidence {
  kind: string;
  id: string;
  status: string;
  accountId: number;
  clientId: number;
  details: Record<string, string>;
}

export interface RecurringDepositHistoryPage {
  accountId: number;
  clientId: number;
  currencyCode: string;
  events: RecurringDepositHistoryEvent[];
  sources: HistorySource[];
  coverage: string[];
  total: number;
  offset: number;
  limit: number;
}

export interface RecurringDepositHistoryDetail {
  event: RecurringDepositHistoryEvent;
  evidence: HistoryEvidence[];
  sources: HistorySource[];
}

export interface HistoryQuery {
  includeAccruals: boolean;
  category: string;
  fromDate: string;
  toDate: string;
  offset: number;
  limit: number;
}

@Injectable()
export class RecurringDepositHistoryService {
  private cachedKey = '';
  private cachedPage: Observable<RecurringDepositHistoryPage> | null = null;

  constructor(private http: HttpClient) {}

  page(accountId: string, query: HistoryQuery): Observable<RecurringDepositHistoryPage> {
    const key = JSON.stringify([
      accountId,
      query
    ]);
    if (this.cachedKey !== key || !this.cachedPage) {
      let params = new HttpParams();
      Object.entries(query).forEach(
        ([
          name,
          value
        ]) => {
          if (value !== '') params = params.set(name, String(value));
        }
      );
      this.cachedKey = key;
      this.cachedPage = this.http
        .get<RecurringDepositHistoryPage>(`/recurringdepositaccounts/${accountId}/history`, { params })
        .pipe(shareReplay({ bufferSize: 1, refCount: true }));
    }
    return this.cachedPage;
  }

  detail(accountId: string, eventId: string): Observable<RecurringDepositHistoryDetail> {
    return this.http.get<RecurringDepositHistoryDetail>(
      `/recurringdepositaccounts/${accountId}/history/${encodeURIComponent(eventId)}`
    );
  }

  invalidate(): void {
    this.cachedKey = '';
    this.cachedPage = null;
  }
}
