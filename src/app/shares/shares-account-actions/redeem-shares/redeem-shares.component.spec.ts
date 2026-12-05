import { FormBuilder } from '@angular/forms';
import { of } from 'rxjs';
import { RedeemSharesComponent } from './redeem-shares.component';
describe('Share redemption into linked savings', () => {
  function setup(linked = true) {
    const shares = { executeSharesAccountCommand: jest.fn().mockReturnValue(of({})) };
    const component = new RedeemSharesComponent(
      new FormBuilder(),
      shares as any,
      { formatDate: () => '2026-12-05' } as any,
      {
        parent: { snapshot: { params: { shareAccountId: 42 } } },
        data: of({ shareAccountActionData: { savingsAccountId: linked ? 7 : null, currentMarketPrice: 10 } })
      } as any,
      { navigate: jest.fn() } as any,
      { businessDate: new Date(), language: { code: 'en' }, dateFormat: 'yyyy-MM-dd' } as any
    );
    component.ngOnInit();
    return { component, shares };
  }
  it('does not submit without a linked savings destination', () => {
    const { component, shares } = setup(false);
    component.redeemSharesForm.patchValue({ requestedDate: new Date(), requestedShares: 2 });
    component.submit();
    expect(shares.executeSharesAccountCommand).not.toHaveBeenCalled();
  });
  it('submits the native redemption without a separate cashier or bank instruction', () => {
    const { component, shares } = setup();
    component.redeemSharesForm.patchValue({ requestedDate: new Date(), requestedShares: 2 });
    component.submit();
    expect(shares.executeSharesAccountCommand).toHaveBeenCalledWith(
      42,
      'redeemshares',
      expect.objectContaining({ requestedShares: 2, unitPrice: 10 })
    );
    expect(shares.executeSharesAccountCommand.mock.calls[0][2].cashierId).toBeUndefined();
    expect(shares.executeSharesAccountCommand.mock.calls[0][2].paymentTypeId).toBeUndefined();
  });
});
