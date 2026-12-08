import { FormBuilder } from '@angular/forms';
import { of } from 'rxjs';
import { PrematureCloseRecurringDepositAccountComponent } from './premature-close-recurring-deposit-account.component';

describe('132.4.4 RD premature settlement', () => {
  it.each([
    10,
    45
  ])('submits direct-withdrawal instruction100 with payment method %s', (method) => {
    const service: any = { executeRecurringDepositsAccountCommand: jest.fn(() => of({})) };
    const component = new PrematureCloseRecurringDepositAccountComponent(
      new FormBuilder(),
      service,
      { formatDate: () => '2026-12-06' } as any,
      { parent: { snapshot: { params: { recurringDepositAccountId: '980' } } } } as any,
      { navigate: jest.fn() } as any,
      { businessDate: new Date(2026, 11, 6), language: { code: 'en' }, dateFormat: 'yyyy-MM-dd' } as any
    );
    component.ngOnInit();
    component.prematureCloseRecurringDepositsAccountForm.patchValue({
      paymentTypeId: method,
      closedOnDate: new Date(2026, 11, 6)
    });
    component.submit();
    expect(service.executeRecurringDepositsAccountCommand).toHaveBeenCalledWith(
      '980',
      'prematureClose',
      expect.objectContaining({ onAccountClosureId: 100, paymentTypeId: method, closedOnDate: '2026-12-06' })
    );
  });
});
