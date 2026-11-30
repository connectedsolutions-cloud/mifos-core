import { TestBed, ComponentFixture } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { LoanBalloonsComponent, BalloonData, BalloonOperation } from './loan-balloons.component';

describe('Loan balloon restructuring', () => {
  let fixture: ComponentFixture<LoanBalloonsComponent>;
  let component: LoanBalloonsComponent;
  let http: HttpTestingController;
  const data = (): BalloonData => ({
    loanId: 42,
    clientId: 7,
    accountNo: 'LN-42',
    clientName: 'Synthetic client',
    currency: 'USD',
    businessDate: '2026-11-24',
    maturity: '2026-12-01',
    currentUserId: 10,
    operations: [],
    availableOverdue: { principal: 200, interest: 30, fee: 5, penalty: 10 },
    configuration: { enabled: true, accountCode: 'TEST-CXC', accountName: 'Balloon CxC', maximumExtensionDays: 90 },
    blockers: [],
    canPrepare: true,
    canValidate: true
  });
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [
        LoanBalloonsComponent,
        TranslateModule.forRoot()
      ], providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations()
      ] }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(LoanBalloonsComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('loanId', 42);
    fixture.detectChanges();
    http.expectOne('/loans/42/balloons').flush(data());
    fixture.detectChanges();
  });
  afterEach(() => http.verify());
  function fill(): void {
    component.form.patchValue({
      name: 'Synthetic relief',
      reason: 'Temporary disruption',
      repaymentSource: 'Seasonal proceeds',
      dueDate: '2027-01-01',
      principal: 200,
      interest: 30,
      fee: 5,
      penalty: 10
    });
  }
  it('keeps amount entry in the setup dialog and off the statement', () => {
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
    expect(fixture.nativeElement.querySelectorAll('input[type="number"]').length).toBe(0);
    component.openSetup();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('input[type="number"]').length).toBe(4);
    expect(fixture.nativeElement.textContent).toContain('LN-42');
    expect(fixture.nativeElement.querySelector('mat-select')).toBeNull();
  });
  it('requests an authoritative quote with exact component selection and no caller-supplied GL/client', () => {
    fill();
    component.quote();
    const request = http.expectOne('/loans/42/balloons/quote');
    expect(request.request.body.components).toEqual({ principal: 200, interest: 30, fee: 5, penalty: 10 });
    expect(request.request.body.clientId).toBeUndefined();
    expect(request.request.body.receivableAccountId).toBeUndefined();
    request.flush({ quoteHash: 'approved-state', plan: { components: data().availableOverdue } });
    component.submit();
    const submit = http.expectOne('/loans/42/balloons');
    expect(submit.request.body.quoteHash).toBe('approved-state');
    submit.flush({ id: 1, status: 'SUBMITTED' });
    http.expectOne('/loans/42/balloons').flush(data());
  });
  it('uses all server-recognized opening and native interest in the component breakdown', () => {
    component.load();
    http.expectOne('/loans/42/balloons').flush({
      ...data(),
      availableOverdue: { principal: 273.86, interest: 140.68, fee: 0, penalty: 0 }
    });
    fill();
    component.moveAll();
    component.quote();
    const request = http.expectOne('/loans/42/balloons/quote');
    expect(request.request.body.components).toEqual({ principal: 273.86, interest: 140.68, fee: 0, penalty: 0 });
    request.flush({ quoteHash: 'all-recognized', daysReduced: 89, remainingOverdue: 0 });
    expect(component.preview.daysReduced).toBe(89);
    expect(component.preview.remainingOverdue).toBe(0);
  });
  it('invalidates a preview when amounts change, including while the old quote is in flight', () => {
    fill();
    component.quote();
    const request = http.expectOne('/loans/42/balloons/quote');
    component.form.controls.principal.setValue(100);
    request.flush({ quoteHash: 'stale' });
    expect(component.preview).toBeUndefined();
    component.submit();
    http.expectNone('/loans/42/balloons');
  });
  it('blocks submission above available debt and does not invent an installment cure', () => {
    fill();
    component.form.controls.principal.setValue(201);
    component.quote();
    expect(component.form.invalid).toBe(true);
    http.expectNone('/loans/42/balloons/quote');
    expect(component.preview).toBeUndefined();
  });
  it('allows a permitted preparer to validate their own submitted proposal', () => {
    const operation = {
      id: 1,
      loanId: 42,
      status: 'SUBMITTED',
      preparedBy: 10,
      quoteHash: 'reviewed'
    } as BalloonOperation;
    expect(component.canValidate(operation)).toBe(true);
    Object.defineProperty(crypto, 'randomUUID', {
      configurable: true,
      value: jest.fn().mockReturnValue('00000000-0000-4000-8000-000000000001')
    });
    component.validate(operation);
    const request = http.expectOne('/loans/42/balloons/1?command=validate');
    expect(request.request.body.quoteHash).toBe('reviewed');
    expect(request.request.body.idempotencyKey).toBeTruthy();
    request.flush({});
    http.expectOne('/loans/42/balloons').flush(data());
  });
  it('requires validation permission and a submitted proposal regardless of preparer', () => {
    const operation = { id: 1, loanId: 42, status: 'SUBMITTED', preparedBy: 10 } as BalloonOperation;
    component.data = { ...data(), canValidate: false };
    expect(component.canValidate(operation)).toBe(false);
    component.validate(operation);
    component.data = data();
    expect(component.canValidate({ ...operation, status: 'EXECUTED' })).toBe(false);
    http.expectNone('/loans/42/balloons/1?command=validate');
    expect(component.canValidate({ ...operation, preparedBy: 11 })).toBe(true);
  });
  it('retains entered amounts after a server-side stale quote rejection', () => {
    fill();
    component.quote();
    http
      .expectOne('/loans/42/balloons/quote')
      .flush({ defaultUserMessage: 'Financial state changed' }, { status: 409, statusText: 'Conflict' });
    expect(component.form.controls.principal.value).toBe(200);
    expect(component.error).toBe('Financial state changed');
    expect(component.preview).toBeUndefined();
  });
  it('ignores an older loan response after the user selects a different loan', () => {
    component.load();
    const old = http.expectOne('/loans/42/balloons');
    fixture.componentRef.setInput('loanId', 43);
    fixture.detectChanges();
    http.expectOne('/loans/43/balloons').flush({ ...data(), loanId: 43, accountNo: 'LN-43' });
    old.flush(data());
    expect(component.data?.accountNo).toBe('LN-43');
    expect(component.form.controls.principal.value).toBe(0);
  });
  it('hides financial creation when a product configuration blocker exists', () => {
    component.data = { ...data(), blockers: ['Configure maximum extension'] };
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Configure maximum extension');
    expect(fixture.nativeElement.querySelector('.balloon-notice')).not.toBeNull();
  });
  it('translates the outstanding balloon notice', () => {
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('es', {
      balloon: { blocker: { outstanding: 'Resuelve el Pago Balloon vigente antes de crear otro.' } }
    });
    translate.use('es');
    component.data = { ...data(), blockers: ['Resolve the outstanding balloon before creating another'] };
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Resuelve el Pago Balloon vigente antes de crear otro.');
    expect(fixture.nativeElement.querySelector('li')).toBeNull();
  });
  it('shows the proposed amount before execution creates an outstanding balance', () => {
    component.data = {
      ...data(),
      operations: [
        {
          id: 1,
          name: 'Synthetic relief',
          status: 'SUBMITTED',
          dueDate: '2027-01-01',
          currency: 'USD',
          preparedBy: 10,
          components: data().availableOverdue,
          outstanding: { principal: 0, interest: 0, fee: 0, penalty: 0 }
        } as BalloonOperation

      ]
    };
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.statement-amount').textContent).toContain('$245.00');
  });
  it('requires a reversal reason and respects financial dependency blockers', () => {
    const operation = { id: 1, loanId: 42, canReverse: true, reversalBlockers: [] } as unknown as BalloonOperation;
    component.reverse(operation);
    http.expectNone('/loans/42/balloons/1?command=reverse');
    component.reversalReasons[1] = 'Wrong component allocation';
    component.reverse({ ...operation, reversalBlockers: ['Later cash payment exists'] });
    http.expectNone('/loans/42/balloons/1?command=reverse');
    component.reverse(operation);
    const reversal = http.expectOne('/loans/42/balloons/1?command=reverse');
    expect(reversal.request.body).toEqual({ reason: 'Wrong component allocation' });
    reversal.flush({});
    http.expectOne('/loans/42/balloons').flush(data());
  });
});
