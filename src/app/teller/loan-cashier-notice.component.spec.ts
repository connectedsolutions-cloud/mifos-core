import { DecimalPipe } from '@angular/common';
import { SettingsService } from 'app/settings/settings.service';
import { TestBed, ComponentFixture } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { FormControl, FormGroup } from '@angular/forms';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { LoanCashierNoticeComponent, LoanCashierOptions } from './loan-cashier-notice.component';

const own = { id: 4, staffId: 7, staffName: 'Operator', tellerId: 2, tellerName: 'Till A', ownSession: true };
const other = { id: 5, staffId: 9, staffName: 'Other employee', tellerId: 3, tellerName: 'Till B', ownSession: false };
const methods: LoanCashierOptions['paymentMethods'] = [
  { id: 1, instrument: 'CASH' as const },
  { id: 2, instrument: 'CHEQUE' as const },
  { id: 3, instrument: null }
];

describe('Loan cashier form routing', () => {
  let fixture: ComponentFixture<LoanCashierNoticeComponent>;
  let component: LoanCashierNoticeComponent;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [
        LoanCashierNoticeComponent,
        TranslateModule.forRoot(),
        NoopAnimationsModule
      ],
      providers: [
        DecimalPipe,
        { provide: SettingsService, useValue: { decimals: 2 } },
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('en', {
      loanCashier: {
        title: 'Cashier movement',
        noSessions: 'Continue without a cashier movement.',
        otherOperator: 'Your confirmation is recorded separately.',
        cashIn: 'Receipt',
        cashOut: 'Outflow',
        cheque: 'Cheque custody does not change physical cash.',
        nonCash: 'No cashier movement.',
        loadError: 'Could not check sessions. Retry.',
        committeeUnavailable: 'Funded session unavailable.'
      }
    });
    translate.use('en');
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(LoanCashierNoticeComponent);
    component = fixture.componentInstance;
    component.form = new FormGroup({ paymentTypeId: new FormControl(1), transactionAmount: new FormControl(25) });
    component.loanId = '42';
    component.currencyCode = 'USD';
  });
  afterEach(() => {
    fixture.destroy();
    http.verify();
  });
  function load(sessions = [
      own,
      other
    ], requiredCashierId: number | null = null): void {
    fixture.detectChanges();
    http
      .expectOne((r) => r.url === '/loans/42/cashier-session-options')
      .flush({ sessions, paymentMethods: methods, requiredCashierId });
    fixture.detectChanges();
  }
  it('blocks confirmation while eligibility is loading', () => {
    fixture.detectChanges();
    expect(component.form.invalid).toBe(true);
    http
      .expectOne((r) => r.url.endsWith('/cashier-session-options'))
      .flush({ sessions: [], paymentMethods: methods, requiredCashierId: null });
  });
  it('automatically uses the current operator session', () => {
    load();
    expect(component.form.value.cashierId).toBe(4);
    expect(component.form.valid).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Operator');
    expect(fixture.nativeElement.querySelector('mat-select')).toBeNull();
  });
  it('requires a non-cashier to choose an available office session and explains attribution', () => {
    load([other]);
    expect(component.form.invalid).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Your confirmation is recorded separately.');
    component.form.get('cashierId').setValue(other.id);
    expect(component.form.valid).toBe(true);
  });
  it('allows no-session actions and does not promise a movement', () => {
    load([]);
    expect(component.form.valid).toBe(true);
    expect(component.form.contains('cashierId')).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Continue without a cashier movement.');
    expect(fixture.nativeElement.textContent).not.toContain('Receipt');
  });
  it('removes the selected session for a bank transfer and restores own routing when cash is chosen again', () => {
    load();
    component.form.get('paymentTypeId').setValue(3);
    expect(component.form.contains('cashierId')).toBe(false);
    expect(component.form.valid).toBe(true);
    component.form.get('paymentTypeId').setValue(1);
    expect(component.form.value.cashierId).toBe(own.id);
  });
  it('shows cheque custody without promising physical cash availability', () => {
    load();
    component.form.get('paymentTypeId').setValue(2);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Cheque custody does not change physical cash.');
    expect(component.form.value.cashierId).toBe(own.id);
  });
  it('does not mistake a failed eligibility request for no sessions', () => {
    fixture.detectChanges();
    http.expectOne((r) => r.url.endsWith('/cashier-session-options')).flush({}, { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    expect(component.form.invalid).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Could not check sessions. Retry.');
  });
  it('does not bypass missing committee custody under the no-session policy', () => {
    component.direction = 'out';
    load([], 99);
    expect(component.form.invalid).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Funded session unavailable.');
  });
  it('ignores disbursal funding constraints when receiving a repayment', () => {
    load([other], 99);
    component.form.get('cashierId').setValue(other.id);
    expect(component.form.valid).toBe(true);
  });
  it('removes routing when proceeds are retained as a refinancing repayment', () => {
    component.form.addControl('applyRefinancingSurplusAsRepayment', new FormControl(false));
    load();
    component.form.get('applyRefinancingSurplusAsRepayment').setValue(true);
    expect(component.form.contains('cashierId')).toBe(false);
    expect(component.form.valid).toBe(true);
  });
  it('makes no session request for a non-money action', () => {
    component.enabled = false;
    fixture.detectChanges();
    expect(component.form.valid).toBe(true);
    http.expectNone((r) => r.url.endsWith('/cashier-session-options'));
  });
  it('uses the savings/client options endpoint and requires delegated selection', () => {
    component.optionsUrl = '/cashier-session-options?accountId=17';
    fixture.detectChanges();
    http
      .expectOne((req) => req.url === component.optionsUrl)
      .flush({ sessions: [other], paymentMethods: methods, requiredCashierId: null, currencyCode: 'USD' });
    fixture.detectChanges();
    expect(component.form.invalid).toBe(true);
    component.form.get('cashierId').setValue(other.id);
    expect(component.form.valid).toBe(true);
  });
  it('does not require a session when activation has no external funding', () => {
    component.activation = true;
    fixture.detectChanges();
    http
      .expectOne((req) => req.url === '/loans/42/cashier-session-options')
      .flush({
        sessions: [other],
        paymentMethods: methods,
        requiredCashierId: null,
        activationAmount: 0,
        bankRoutes: [{ paymentTypeId: 1, bankAccountId: 19, bankName: 'Test Bank', currencyCode: 'USD' }]
      });
    fixture.detectChanges();
    expect(component.instrument).toBeNull();
    expect(component.bankRoute).toBeNull();
    expect(component.form.get('cashierId')).toBeNull();
    expect(component.form.valid).toBe(true);
  });
  it('uses the mapped bank even when the payment method is flagged cash', () => {
    fixture.detectChanges();
    http
      .expectOne((req) => req.url === '/loans/42/cashier-session-options')
      .flush({
        sessions: [own],
        paymentMethods: methods,
        requiredCashierId: null,
        bankRoutes: [{ paymentTypeId: 1, bankAccountId: 19, bankName: 'Test Bank', currencyCode: 'USD' }]
      });
    fixture.detectChanges();
    expect(component.bankRoute?.bankName).toBe('Test Bank');
    expect(component.instrument).toBeNull();
    expect(component.form.get('cashierId')).toBeNull();
    expect(component.form.valid).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Test Bank');
  });
});
