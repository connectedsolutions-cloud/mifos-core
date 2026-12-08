import { FormBuilder } from '@angular/forms';
import { of } from 'rxjs';
import { PostInterestAsOnSavingsAccountComponent } from './post-interest-as-on-savings-account.component';

describe('130.4.3 dated interest request', () => {
  it('requests the explicit native posting date using the case-sensitive API parameter', () => {
    const savings: any = { executeSavingsAccountTransactionsCommand: jest.fn(() => of({})) };
    const component = new PostInterestAsOnSavingsAccountComponent(
      new FormBuilder(),
      savings,
      { formatDate: () => '05 December 2026' } as any,
      { snapshot: { params: { savingAccountId: '902' } } } as any,
      { navigate: jest.fn() } as any,
      { businessDate: new Date(2026, 11, 5), language: { code: 'en' }, dateFormat: 'dd MMMM yyyy' } as any
    );
    component.ngOnInit();
    component.postInterestSavingsAccountForm.controls.transactionDate.setValue(new Date(2026, 11, 5));
    component.submit();
    const [
      account,
      command,
      payload
    ] = savings.executeSavingsAccountTransactionsCommand.mock.calls[0];
    expect(account).toBe('902');
    expect(command).toBe('postInterestAsOn');
    expect(payload.isPostInterestAsOn).toBe(true);
    expect(payload.transactionDate).toBe('05 December 2026');
    expect(payload.IsPostInterestAsOn).toBeUndefined();
    expect(payload.paymentTypeId).toBeUndefined();
  });
});
