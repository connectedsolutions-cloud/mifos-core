import { FormBuilder } from '@angular/forms';
import { of } from 'rxjs';
import { RecoveryRepaymentComponent } from './recovery-repayment.component';
describe('Dedicated recovery routing submission', () => {
  let component: RecoveryRepaymentComponent;
  let loans: any;
  let sessions: any;
  let router: any;
  beforeEach(() => {
    loans = { submitLoanActionButton: jest.fn().mockReturnValue(of({})) };
    sessions = { refreshSession: jest.fn() };
    router = { navigate: jest.fn() };
    component = new RecoveryRepaymentComponent(
      new FormBuilder(),
      loans,
      { snapshot: { params: { loanId: '42' } } } as any,
      router,
      { formatDate: () => '2026-12-04' } as any,
      { language: { code: 'en' }, dateFormat: 'yyyy-MM-dd' } as any,
      sessions
    );
    component.createRecoveryRepaymentLoanForm();
  });
  it('blocks invalid submission before the native command', () => {
    component.submit();
    expect(loans.submitLoanActionButton).not.toHaveBeenCalled();
  });
  it('preserves delegated selection, native recovery command and refreshes after success', () => {
    component.recoveryRepaymentLoanForm.patchValue({ transactionAmount: 10, paymentTypeId: 1 });
    component.recoveryRepaymentLoanForm.addControl('cashierId', new FormBuilder().control(9));
    component.submit();
    expect(loans.submitLoanActionButton).toHaveBeenCalledWith(
      '42',
      expect.objectContaining({ cashierId: 9, transactionAmount: 10, paymentTypeId: 1 }),
      'recoverypayment'
    );
    expect(sessions.refreshSession).toHaveBeenCalledTimes(1);
    expect(router.navigate).toHaveBeenCalled();
  });
});
