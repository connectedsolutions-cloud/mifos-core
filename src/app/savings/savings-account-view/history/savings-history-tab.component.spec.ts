import { TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { SettingsService } from 'app/settings/settings.service';
import { SavingsHistoryTabComponent } from './savings-history-tab.component';
import { SavingsHistoryService } from './savings-history.service';

describe('Savings history tab', () => {
  const event = {
    id: 'transaction:1',
    category: 'transaction',
    type: 'transaction.1',
    date: '2026-12-07',
    amount: '10.00',
    balance: '10.00',
    details: {}
  };
  const queryParams = new BehaviorSubject(convertToParamMap({}));
  const route = {
    parent: { paramMap: of(convertToParamMap({ savingAccountId: '9' })) },
    queryParamMap: queryParams,
    snapshot: { queryParamMap: convertToParamMap({}) }
  };
  const service = { page: jest.fn(), detail: jest.fn(), invalidate: jest.fn() };

  beforeEach(async () => {
    queryParams.next(convertToParamMap({}));
    route.snapshot.queryParamMap = convertToParamMap({});
    service.page.mockReturnValue(
      of({
        accountId: 9,
        clientId: 3,
        currencyCode: 'USD',
        events: [event],
        sources: [{ name: 'passbooks', status: 'restricted' }],
        total: 1,
        offset: 0,
        limit: 30
      })
    );
    service.detail.mockReturnValue(
      of({ event, sources: [], evidence: [{ kind: 'transaction', id: '1', accountId: 9, clientId: 3, details: {} }] })
    );
    await TestBed.configureTestingModule({
      imports: [
        SavingsHistoryTabComponent,
        TranslateModule.forRoot(),
        NoopAnimationsModule
      ],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: route },
        { provide: SettingsService, useValue: { dateFormat: 'dd MMMM yyyy', language: { code: 'en-US' } } }]
    })
      .overrideComponent(SavingsHistoryTabComponent, {
        set: { providers: [{ provide: SavingsHistoryService, useValue: service }] }
      })
      .compileComponents();
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('en-US', {
      savingsHistory: { events: { transaction: { '1': 'Deposit', '10': 'Interest accrued' } } }
    });
    translate.use('en-US');
  });

  it('loads hidden-accrual defaults and renders exact transaction evidence and source restrictions', () => {
    const fixture = TestBed.createComponent(SavingsHistoryTabComponent);
    fixture.detectChanges();
    expect(service.page).toHaveBeenLastCalledWith('9', expect.objectContaining({ includeAccruals: false }));
    expect(fixture.nativeElement.textContent).toContain('Deposit');
    expect(fixture.nativeElement.textContent).toContain('savingsHistory.status.restricted');
    expect(fixture.nativeElement.querySelector('aside a').getAttribute('href')).toBe(
      '/clients/3/savings-accounts/9/transactions/1/general'
    );
  });

  it('opens a direct hidden accrual even when the visible page is empty', () => {
    const selected = convertToParamMap({ event: 'transaction:10' });
    route.snapshot.queryParamMap = selected;
    queryParams.next(selected);
    service.page.mockReturnValue(of({ currencyCode: 'USD', events: [], sources: [], total: 0 }));
    service.detail.mockReturnValue(
      of({ event: { ...event, id: 'transaction:10', type: 'transaction.10' }, evidence: [], sources: [] })
    );
    const fixture = TestBed.createComponent(SavingsHistoryTabComponent);
    fixture.detectChanges();
    expect(service.detail).toHaveBeenLastCalledWith('9', 'transaction:10');
    expect(fixture.nativeElement.textContent).toContain('Interest accrued');
    expect(fixture.nativeElement.querySelector('aside').textContent).toContain('$10.00');
  });

  it('distinguishes failed reads from an empty history and clears old evidence', () => {
    service.page.mockReturnValue(throwError(() => ({ status: 403 })));
    const fixture = TestBed.createComponent(SavingsHistoryTabComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain('savingsHistory.restricted');
    expect(fixture.nativeElement.querySelector('.history-empty')).toBeNull();
    expect(fixture.componentInstance.detail).toBeNull();
  });

  it('updates filter URL and resets paging/selection instead of filtering a single client page', () => {
    const fixture = TestBed.createComponent(SavingsHistoryTabComponent);
    const navigate = jest.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture.componentInstance.filter('accruals', 1);
    expect(navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({ queryParams: { accruals: 1, offset: null, event: null } })
    );
  });
});
