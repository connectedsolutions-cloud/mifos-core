import { FormBuilder } from '@angular/forms';
import { of } from 'rxjs';
import { ApplyAnnualFeesSavingsAccountComponent } from './apply-annual-fees-savings-account.component';

describe('130.4.5 configured annual fee', () => {
  const annual = (id: number, name = 'Cuota anual USD') => ({
    id,
    name,
    chargeTimeType: { id: 6 },
    isActive: true,
    amount: 5,
    amountOutstanding: 3
  });
  function setup(charges: any[]) {
    const savings: any = { executeSavingsAccountChargesCommand: jest.fn(() => of({})) };
    const component = new ApplyAnnualFeesSavingsAccountComponent(
      new FormBuilder(),
      savings,
      { formatDate: () => '05 December 2026' } as any,
      { snapshot: { params: { savingAccountId: '902' } }, data: of({ savingsAccountActionData: { charges } }) } as any,
      { navigate: jest.fn() } as any,
      { businessDate: new Date(2026, 11, 5), language: { code: 'en' }, dateFormat: 'dd MMMM yyyy' } as any
    );
    component.ngOnInit();
    component.applyAnnualFeesForm.controls.dueDate.setValue(new Date(2026, 11, 5));
    return { component, savings };
  }
  it('submits the actual configured USD annual charge regardless of its name', () => {
    const { component, savings } = setup([
      annual(22),
      { ...annual(23), chargeTimeType: { id: 2 } }]);
    component.submit();
    expect(savings.executeSavingsAccountChargesCommand).toHaveBeenCalledWith(
      '902',
      'paycharge',
      expect.objectContaining({ amount: 3 }),
      22
    );
    expect(savings.executeSavingsAccountChargesCommand.mock.calls[0][2].chargeId).toBeUndefined();
  });
  it('requires explicit selection when more than one active annual charge exists', () => {
    const { component, savings } = setup([
      annual(22),
      annual(23, 'Another annual charge')]);
    component.submit();
    expect(savings.executeSavingsAccountChargesCommand).not.toHaveBeenCalled();
    component.selectCharge(23);
    component.submit();
    expect(savings.executeSavingsAccountChargesCommand.mock.calls[0][3]).toBe(23);
  });
  it('cannot submit an undefined ID when there is no active annual charge', () => {
    const { component, savings } = setup([
      { ...annual(22), isActive: false },
      { ...annual(23), chargeTimeType: { id: 2 } }
    ]);
    component.applyAnnualFeesForm.controls.amount.setValue(5);
    component.submit();
    expect(savings.executeSavingsAccountChargesCommand).not.toHaveBeenCalled();
  });
  it('cannot submit zero or negative payment amounts', () => {
    const { component, savings } = setup([annual(22)]);
    for (const value of [
      0,
      -1
    ]) {
      component.applyAnnualFeesForm.controls.amount.setValue(value);
      component.submit();
    }
    expect(savings.executeSavingsAccountChargesCommand).not.toHaveBeenCalled();
  });
});
