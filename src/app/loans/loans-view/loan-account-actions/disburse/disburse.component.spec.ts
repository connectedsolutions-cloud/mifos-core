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
    component.dataObject = {
      amount: 10000,
      canApplyRefinancingSurplusAsRepayment: true,
      disbursalMethodPaymentTypeId: 4,
      paymentTypeOptions: [
        { id: 4, name: 'Cash Payment', isCashPayment: true },
        { id: 1, name: 'Money Transfer', isCashPayment: false }
      ]
    };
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
  it('shows server net cash with withheld fee and tax while submitting native principal', () => {
    component.dataObject.amount = 500;
    component.dataObject.netDisbursalAmount = 480.22;
    component.setDisbursementLoanDetails();
    expect(component.withheldChargesAndTax).toBe(19.78);
    expect(component.netCashToDeliver).toBe(480.22);
    component.submit();
    expect(loans.loanActionButtons.mock.calls[0][2].transactionAmount).toBe(500);
    expect(loans.loanActionButtons.mock.calls[0][2].netDisbursalAmount).toBeUndefined();
  });

  it('does not show a stale quote for an edited principal or guess missing/invalid net', () => {
    component.dataObject.netDisbursalAmount = 480.22;
    component.disbursementLoanForm.patchValue({ transactionAmount: 300 });
    expect(component.netCashToDeliver).toBeNull();
    expect(component.withheldChargesAndTax).toBeNull();
    component.setDisbursementLoanDetails();
    for (const net of [
      undefined,
      null,
      -1,
      NaN,
      10001
    ]) {
      component.dataObject.netDisbursalAmount = net;
      expect(component.netCashToDeliver).toBeNull();
    }
  });

  it('preserves valid zero net and does not deduct charges twice', () => {
    component.dataObject.amount = 500;
    component.dataObject.netDisbursalAmount = 0;
    component.setDisbursementLoanDetails();
    expect(component.netCashToDeliver).toBe(0);
    expect(component.withheldChargesAndTax).toBe(500);
  });
  it('submits fixed approved principal even if the backing control is changed', () => {
    component.dataObject.amount = 500;
    component.disbursementLoanForm.patchValue({ transactionAmount: 300 });
    component.submit();
    expect(loans.loanActionButtons.mock.calls[0][2].transactionAmount).toBe(500);
  });
  it('uses the configured method in the widget and command, regardless of a changed backing control', () => {
    expect(component.netDeliveryLabel).toBe('labels.inputs.Net cash to deliver');
    component.dataObject.disbursalMethodPaymentTypeId = 1;
    component.setDisbursementLoanDetails();
    expect(component.configuredPaymentMethod.name).toBe('Money Transfer');
    expect(component.netDeliveryLabel).toBe('labels.inputs.Net amount to deliver');
    component.disbursementLoanForm.patchValue({ paymentTypeId: 4 });
    component.submit();
    expect(loans.loanActionButtons.mock.calls[0][2].paymentTypeId).toBe(1);
  });
  it('does not offer a cash fallback or submit without a configured method', () => {
    delete component.dataObject.disbursalMethodPaymentTypeId;
    component.setDisbursementLoanDetails();
    component.submit();
    expect(component.configuredPaymentMethod).toBeNull();
    expect(loans.loanActionButtons).not.toHaveBeenCalled();
  });
});
