import { TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { SettingsService } from 'app/settings/settings.service';
import { RecurringDepositHistoryTabComponent } from './recurring-deposit-history-tab.component';
import { RecurringDepositHistoryService } from './recurring-deposit-history.service';

describe('Recurring-deposit history tab', () => {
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
    parent: { paramMap: of(convertToParamMap({ recurringDepositAccountId: '9' })) },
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
        sources: [{ name: 'renewals', status: 'restricted' }],
        total: 1,
        offset: 0,
        limit: 30
      })
    );
    service.detail.mockReturnValue(
      of({
        event,
        sources: [],
        evidence: [{ kind: 'transaction', status: 'available', id: '1', accountId: 9, clientId: 3, details: {} }]
      })
    );
    await TestBed.configureTestingModule({
      imports: [
        RecurringDepositHistoryTabComponent,
        TranslateModule.forRoot(),
        NoopAnimationsModule
      ],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: route },
        { provide: SettingsService, useValue: { dateFormat: 'dd MMMM yyyy', language: { code: 'en-US' } } }]
    })
      .overrideComponent(RecurringDepositHistoryTabComponent, {
        set: { providers: [{ provide: RecurringDepositHistoryService, useValue: service }] }
      })
      .compileComponents();
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('en-US', {
      recurringDepositHistory: { events: { transaction: { '1': 'Deposit', '10': 'Interest accrued' } } }
    });
    translate.use('en-US');
  });

  it('loads hidden-accrual defaults and renders exact transaction evidence and source restrictions', () => {
    const fixture = TestBed.createComponent(RecurringDepositHistoryTabComponent);
    fixture.detectChanges();
    expect(service.page).toHaveBeenLastCalledWith('9', expect.objectContaining({ includeAccruals: false }));
    expect(fixture.nativeElement.textContent).toContain('Deposit');
    expect(fixture.nativeElement.textContent).toContain('recurringDepositHistory.status.restricted');
    expect(fixture.nativeElement.querySelector('aside a').getAttribute('href')).toBe(
      '/clients/3/recurring-deposits-accounts/9/transactions/1'
    );
  });

  it('preserves event buttons between pointer-down and click change detection', () => {
    const fixture = TestBed.createComponent(RecurringDepositHistoryTabComponent);
    fixture.detectChanges();
    const button = fixture.nativeElement.querySelector('button.history-event');
    button.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('button.history-event')).toBe(button);
    const navigate = jest.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    button.click();
    expect(navigate).toHaveBeenCalledWith([], expect.objectContaining({ queryParams: { event: event.id } }));
  });

  it('omits monetary labels when lifecycle JSON omits amount and balance', () => {
    const lifecycle = {
      id: 'lifecycle:closed',
      category: 'lifecycle',
      type: 'lifecycle.closed',
      date: event.date,
      details: {}
    };
    service.page.mockReturnValue(of({ currencyCode: 'USD', events: [lifecycle], sources: [], total: 1 }));
    service.detail.mockReturnValue(of({ event: lifecycle, evidence: [], sources: [] }));
    const fixture = TestBed.createComponent(RecurringDepositHistoryTabComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.event-amount')).toBeNull();
    expect(fixture.nativeElement.querySelector('.event-facts').textContent).not.toContain(
      'recurringDepositHistory.fields.amount'
    );
    expect(fixture.nativeElement.querySelector('.event-facts').textContent).not.toContain(
      'recurringDepositHistory.balance'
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
    const fixture = TestBed.createComponent(RecurringDepositHistoryTabComponent);
    fixture.detectChanges();
    expect(service.detail).toHaveBeenLastCalledWith('9', 'transaction:10');
    expect(fixture.nativeElement.textContent).toContain('Interest accrued');
    expect(fixture.nativeElement.querySelector('aside').textContent).toContain('$10.00');
  });

  it('distinguishes failed reads from an empty history and clears old evidence', () => {
    service.page.mockReturnValue(throwError(() => ({ status: 403 })));
    const fixture = TestBed.createComponent(RecurringDepositHistoryTabComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain(
      'recurringDepositHistory.restricted'
    );
    expect(fixture.nativeElement.querySelector('.history-empty')).toBeNull();
    expect(fixture.componentInstance.detail).toBeNull();
  });

  it('updates filter URL and resets paging/selection instead of filtering a single client page', () => {
    const fixture = TestBed.createComponent(RecurringDepositHistoryTabComponent);
    const navigate = jest.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture.componentInstance.filter('accruals', 1);
    expect(navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({ queryParams: { accruals: 1, offset: null, event: null } })
    );
  });
  it('labels scheduled contributions and instruction attempts without signed posted amounts', () => {
    const schedule: typeof event = {
      ...event,
      id: 'schedule:70',
      category: 'schedule',
      type: 'schedule.installment',
      amount: null,
      balance: null
    };
    const attempt: typeof event = {
      ...event,
      id: 'instruction:80',
      category: 'instruction',
      type: 'instruction.run',
      amount: null,
      balance: null
    };
    service.page.mockReturnValue(
      of({ accountId: 9, clientId: 3, currencyCode: 'USD', events: [
          schedule,
          attempt
        ], sources: [], total: 2, offset: 0, limit: 30 })
    );
    service.detail.mockReturnValue(of({ event: schedule, evidence: [], sources: [] }));
    const fixture = TestBed.createComponent(RecurringDepositHistoryTabComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('recurringDepositHistory.scheduleNotice');
    expect(fixture.nativeElement.querySelectorAll('.history-event .event-amount').length).toBe(0);
    expect(fixture.nativeElement.querySelector('.history-event .event-status')).toBeNull();
  });
});
