import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { SavingsHistoryService } from './savings-history.service';

describe('Savings history HTTP contract', () => {
  const query = { includeAccruals: false, category: 'all', fromDate: '', toDate: '', offset: 0, limit: 30 };

  beforeEach(() =>
    TestBed.configureTestingModule({ providers: [
        SavingsHistoryService,
        provideHttpClient(),
        provideHttpClientTesting()
      ] })
  );
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('sends server-side filters, shares a completed page across selections and refreshes on demand', () => {
    const service = TestBed.inject(SavingsHistoryService);
    const http = TestBed.inject(HttpTestingController);
    service.page('9', query).subscribe();
    const request = http.expectOne((req) => req.url === '/savingsaccounts/9/history');
    expect(request.request.params.get('includeAccruals')).toBe('false');
    expect(request.request.params.get('limit')).toBe('30');
    request.flush({ events: [], total: 0 });
    service.page('9', query).subscribe();
    http.expectNone((req) => req.url === '/savingsaccounts/9/history');
    service.invalidate();
    service.page('9', query).subscribe();
    http.expectOne((req) => req.url === '/savingsaccounts/9/history').flush({ events: [], total: 0 });
  });

  it('encodes exact hidden-event identity for detail without enabling accruals or guessing a transaction journal', () => {
    TestBed.inject(SavingsHistoryService).detail('9', 'transaction:105').subscribe();
    TestBed.inject(HttpTestingController)
      .expectOne('/savingsaccounts/9/history/transaction%3A105')
      .flush({ event: { id: 'transaction:105' } });
  });
});
