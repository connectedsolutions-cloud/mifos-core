import { FormBuilder } from '@angular/forms';
import { of } from 'rxjs';
import { CloseFixedDepositsAccountComponent } from './close-fixed-deposits-account.component';

describe('132.4.6.1 FD principal-only residual destination', () => {
  function setup() {
    const service: any = { executeFixedDepositsAccountCommand: jest.fn(() => of({})) };
    const component = new CloseFixedDepositsAccountComponent(
      new FormBuilder(),
      service,
      { formatDate: () => '2026-12-06' } as any,
      {
        data: of({ fixedDepositsAccountActionData: { savingsAccounts: [{ id: 22 }], onAccountClosureOptions: [
              { id: 200 },
              { id: 300 },
              { id: 400 }] } }),
        parent: { snapshot: { params: { fixedDepositAccountId: '12' } } }
      } as any,
      { navigate: jest.fn() } as any,
      { businessDate: new Date(2026, 11, 6), language: { code: 'en' }, dateFormat: 'yyyy-MM-dd' } as any
    );
    component.ngOnInit();
    component.closeOnMaturityAccountForm.patchValue({ closedOnDate: new Date(2026, 11, 6), onAccountClosureId: 400 });
    return { component, service };
  }
  it('requires an explicit savings destination and submits it for principal-only renewal', () => {
    const { component, service } = setup();
    component.submit();
    expect(service.executeFixedDepositsAccountCommand).not.toHaveBeenCalled();
    component.closeOnMaturityAccountForm.patchValue({ toSavingsAccountId: 22 });
    component.submit();
    expect(service.executeFixedDepositsAccountCommand).toHaveBeenCalledWith(
      '12',
      'close',
      expect.objectContaining({ onAccountClosureId: 400, toSavingsAccountId: 22 })
    );
  });
  it('does not require or submit a residual destination for full-net renewal', () => {
    const { component, service } = setup();
    component.closeOnMaturityAccountForm.patchValue({ onAccountClosureId: 300 });
    expect(component.closeOnMaturityAccountForm.contains('toSavingsAccountId')).toBe(false);
    component.submit();
    expect(service.executeFixedDepositsAccountCommand).toHaveBeenCalledWith(
      '12',
      'close',
      expect.not.objectContaining({ toSavingsAccountId: expect.anything() })
    );
  });
});
