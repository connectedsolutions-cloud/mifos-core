import { TestBed } from '@angular/core/testing';
import { UntypedFormBuilder } from '@angular/forms';
import { Clipboard } from '@angular/cdk/clipboard';
import { Subject } from 'rxjs';
import { CopyFeedbackService } from 'app/shared/copy-feedback.service';
import { MakeRepaymentComponent } from './make-repayment.component';

describe('Balloon repayment amount suggestion', () => {
  let component: MakeRepaymentComponent;
  let response: Subject<any>;

  beforeEach(() => {
    const clipboard = { copy: jest.fn().mockReturnValue(true) };
    TestBed.configureTestingModule({
      providers: [
        { provide: Clipboard, useValue: clipboard },
        { provide: CopyFeedbackService, useValue: { copy: (value: string) => clipboard.copy(value) } }
      ]
    });
    response = new Subject();
    component = TestBed.runInInjectionContext(
      () =>
        new MakeRepaymentComponent(
          new UntypedFormBuilder(),
          {
            previewBalloonPayment: jest.fn().mockReturnValue(response),
            submitLoanActionButton: jest.fn().mockReturnValue({ subscribe: (callback: () => void) => callback() })
          } as any,
          { snapshot: { params: { loanId: '42' } } } as any,
          { navigate: jest.fn() } as any,
          {} as any,
          { businessDate: '2026-11-29', language: { code: 'es' }, dateFormat: 'dd MMMM yyyy' } as any,
          { setShouldRefresh: jest.fn() } as any
        )
    );
    component.dataObject = { amount: 149.24, currency: { decimalPlaces: 2 } };
    component.command = 'repayment';
    component.balloonOptions = [
      { id: 1, outstanding: { principal: 102.73, interest: 0.05, fee: 0, penalty: 0 } },
      { id: 2, outstanding: { principal: 50, interest: 3, fee: 2, penalty: 1 } }
    ];
    component.createRepaymentLoanForm();
    component.setRepaymentLoanDetails();
  });

  it('suggests the selected remaining balance, including all components', () => {
    component.repaymentLoanForm.controls.balloonId.setValue(1);
    expect(component.repaymentLoanForm.value.transactionAmount).toBe(102.78);
    component.repaymentLoanForm.controls.balloonId.setValue(2);
    expect(component.repaymentLoanForm.value.transactionAmount).toBe(56);
  });

  it('allows partial payment and restores the entered regular payoff when switching back', () => {
    component.repaymentLoanForm.controls.transactionAmount.setValue(938.02);
    component.repaymentLoanForm.controls.balloonId.setValue(1);
    component.repaymentLoanForm.controls.transactionAmount.setValue(10);
    expect(component.repaymentLoanForm.value.transactionAmount).toBe(10);
    component.repaymentLoanForm.controls.balloonId.setValue(null);
    expect(component.repaymentLoanForm.value.transactionAmount).toBe(938.02);
  });

  it('uses outstanding rather than the original balloon amount and clears stale feedback', () => {
    component.balloonOptions[0].components = { principal: 200, interest: 20 };
    component.balloonOptions[0].outstanding = { principal: 25, interest: 0, fee: 0, penalty: 0 };
    component.balloonPaymentPreview = { quoteHash: 'old' };
    component.balloonPreviewError = 'Previous amount exceeded balance';
    component.repaymentLoanForm.controls.balloonId.setValue(1);
    expect(component.repaymentLoanForm.value.transactionAmount).toBe(25);
    expect(component.balloonPaymentPreview).toBeUndefined();
    expect(component.balloonPreviewError).toBe('');
  });

  it('submits a balloon payment without a preview', () => {
    const submit = component['loanService'].submitLoanActionButton as jest.Mock;
    component.repaymentLoanForm.controls.balloonId.setValue(1);
    component.balloonPaymentPreview = undefined;
    component.submit();
    expect(submit).toHaveBeenCalled();
    expect(submit.mock.calls[0][1].balloonId).toBe(1);
    expect(submit.mock.calls[0][1].balloonQuoteHash).toBeUndefined();
  });

  it('sends the preview quote when one was reviewed', () => {
    const submit = component['loanService'].submitLoanActionButton as jest.Mock;
    component.repaymentLoanForm.controls.balloonId.setValue(1);
    component.balloonPaymentPreview = { quoteHash: 'reviewed' };
    component.submit();
    expect(submit.mock.calls[0][1].balloonQuoteHash).toBe('reviewed');
  });

  it('shows the balloon policy only for an early balloon with a pending regular repayment', () => {
    component.balloonOptions[0].dueDate = '2026-12-15';
    component.balloonOptions[1].dueDate = '2026-11-01';
    component['schedulePeriods'] = [
      { period: 1, dueDate: [
          2026,
          11,
          1
        ], totalOutstandingForPeriod: 40 },
      { period: 2, dueDate: [
          2026,
          12,
          1
        ], totalOutstandingForPeriod: 40 },
      { period: 3, balloonOperationId: 9, dueDate: [
          2026,
          11,
          1
        ], totalOutstandingForPeriod: 10 }
    ];
    expect(component.showBalloonPaymentPolicy()).toBe(false);
    component.repaymentLoanForm.controls.balloonId.setValue(1);
    expect(component.showBalloonPaymentPolicy()).toBe(true);
    component.repaymentLoanForm.controls.balloonId.setValue(2);
    expect(component.showBalloonPaymentPolicy()).toBe(false);
    component.repaymentLoanForm.controls.balloonId.setValue(1);
    component['schedulePeriods'] = [{ period: 2, dueDate: [
          2026,
          12,
          1
        ], totalOutstandingForPeriod: 40 }];
    expect(component.showBalloonPaymentPolicy()).toBe(false);
  });

  it('hides the regular portion breakdown while a balloon payment is selected', () => {
    expect(component.showDetails()).toBe(true);
    component.repaymentLoanForm.controls.balloonId.setValue(1);
    expect(component.showDetails()).toBe(false);
    component.repaymentLoanForm.controls.balloonId.setValue(null);
    expect(component.showDetails()).toBe(true);
  });

  it('totals the visible portions', () => {
    component.dataObject = {
      penaltyChargesPortion: 0,
      feeChargesPortion: 0,
      interestPortion: 0.05,
      principalPortion: 102.73
    };
    expect(component.portionTotal()).toBeCloseTo(102.78, 2);
    expect(component.portionRows().map((row) => row.key)).toEqual([
      'penalty',
      'fee',
      'interest',
      'principal',
      'total'
    ]);
  });

  it('copies the displayed amount', () => {
    const clipboard = TestBed.inject(Clipboard);
    const button = document.createElement('button');
    button.innerHTML = '<span class="copy-amount-figure">102.73</span>';
    component.copyDisplayedAmount({ currentTarget: button } as unknown as Event, 'principal');
    expect(clipboard.copy).toHaveBeenCalledWith('102.73');
    expect(component.copiedAmountKey).toBe('principal');
  });

  it('ignores a late error for the previous selection', () => {
    component.repaymentLoanForm.controls.balloonId.setValue(1);
    component.previewBalloonPayment();
    component.repaymentLoanForm.controls.balloonId.setValue(2);
    response.error({ error: { errors: [{ defaultUserMessage: 'Old balance error' }] } });
    expect(component.balloonPreviewError).toBe('');
    expect(component.balloonPaymentPreview).toBeUndefined();
    expect(component.repaymentLoanForm.value.transactionAmount).toBe(56);
  });
});
