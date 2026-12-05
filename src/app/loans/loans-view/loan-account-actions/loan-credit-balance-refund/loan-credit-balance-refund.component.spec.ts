import { FormBuilder } from '@angular/forms';
import { of } from 'rxjs';
import { LoanCreditBalanceRefundComponent } from './loan-credit-balance-refund.component';
describe('Customer refund routing submission', () => {
  it('retains the selected source and refreshes after native refund confirmation', () => {
    const loans = { submitLoanActionButton: jest.fn().mockReturnValue(of({})) };
    const sessions = { refreshSession: jest.fn() };
    const component = new LoanCreditBalanceRefundComponent(
      new FormBuilder(),
      loans as any,
      { snapshot: { params: { loanId: '42' } } } as any,
      { navigate: jest.fn() } as any,
      { formatDate: () => '2026-12-04' } as any,
      { language: { code: 'en' }, dateFormat: 'yyyy-MM-dd' } as any,
      sessions as any
    );
    component.dataObject = { type: { code: 'loanTransactionType.creditBalanceRefund' } };
    component.createCreditBalanceLoanForm();
    component.creditBalanceLoanForm.patchValue({ transactionAmount: 5, paymentTypeId: 1 });
    component.creditBalanceLoanForm.addControl('cashierId', new FormBuilder().control(9));
    component.submit();
    expect(loans.submitLoanActionButton).toHaveBeenCalledWith(
      '42',
      expect.objectContaining({ cashierId: 9, transactionAmount: 5 }),
      'creditBalanceRefund'
    );
    expect(sessions.refreshSession).toHaveBeenCalledTimes(1);
  });
});
