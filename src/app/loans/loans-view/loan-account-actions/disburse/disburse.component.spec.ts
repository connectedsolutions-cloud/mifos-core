import { FormBuilder } from '@angular/forms';
import { of } from 'rxjs';
import { DisburseComponent } from './disburse.component';

describe('DisburseComponent refinancing surplus repayment', () => {
  let component: DisburseComponent;
  let loans: any;

  beforeEach(() => {
    loans = {
      getLoanDelinquencyDataForTemplate: jest.fn(() => of({})),
      loanActionButtons: jest.fn(() => of({}))
    };
    const route: any = { snapshot: { params: { loanId: '42' } } };
    const router: any = { navigate: jest.fn() };
    const dates: any = { formatDate: jest.fn(() => '20 October 2026') };
    const settings: any = { businessDate: new Date(2026, 9, 20), language: { code: 'en' }, dateFormat: 'dd MMMM yyyy' };
    component = new DisburseComponent(new FormBuilder(), loans, route, router, dates, settings);
    component.dataObject = { amount: 10000, canApplyRefinancingSurplusAsRepayment: true };
    component.ngOnInit();
  });

  it('defaults to paying the remaining proceeds to the borrower', () => {
    expect(component.disbursementLoanForm.get('applyRefinancingSurplusAsRepayment').value).toBe(false);
    component.submit();
    expect(loans.loanActionButtons.mock.calls[0][2].applyRefinancingSurplusAsRepayment).toBeUndefined();
  });

  it('sends the explicit retention choice in the disbursement command', () => {
    component.disbursementLoanForm.patchValue({ applyRefinancingSurplusAsRepayment: true });
    component.submit();
    const [
      loanId,
      action,
      payload
    ] = loans.loanActionButtons.mock.calls[0];
    expect(loanId).toBe('42');
    expect(action).toBe('disburse');
    expect(payload.applyRefinancingSurplusAsRepayment).toBe(true);
    expect(payload.transactionAmount).toBe(10000);
  });

  it('does not send retention for an ineligible or older-server template', () => {
    delete component.dataObject.canApplyRefinancingSurplusAsRepayment;
    component.disbursementLoanForm.patchValue({ applyRefinancingSurplusAsRepayment: true });
    component.submit();
    expect(loans.loanActionButtons.mock.calls[0][2].applyRefinancingSurplusAsRepayment).toBeUndefined();
  });
});
