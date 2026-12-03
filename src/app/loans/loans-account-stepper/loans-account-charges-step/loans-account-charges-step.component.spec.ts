import { LoansAccountChargesStepComponent } from './loans-account-charges-step.component';
import { withLoanChargeInputAmount } from 'app/loans/loan-application-payload';

describe('LoansAccountChargesStepComponent daily mora', () => {
  it('keeps the product rate definition out of the loan application charges', () => {
    const component = new LoansAccountChargesStepComponent(
      {} as any,
      {} as any,
      { snapshot: { params: {} } } as any,
      {} as any
    );
    const mora = { id: 5, chargeTimeType: { id: 19 } };
    const insurance = { id: 3, chargeTimeType: { id: 8 } };
    component.loansAccountProductTemplate = {
      chargeOptions: [
        insurance,
        mora
      ],
      overdueCharges: [mora],
      charges: [
        insurance,
        mora
      ]
    };

    component.ngOnChanges();

    expect(component.chargeData.map((charge: any) => charge.id)).toEqual([3]);
    expect(component.overDueChargesDataSource).toEqual([]);
    expect(component.loansAccountCharges.charges.map((charge: any) => charge.chargeId)).toEqual([3]);
  });

  it('edits and submits a saved percentage instead of the calculated charge amount', () => {
    const component = new LoansAccountChargesStepComponent(
      {} as any,
      {} as any,
      { snapshot: { params: {} } } as any,
      {} as any
    );
    const handlingCharge = {
      id: 851,
      chargeId: 5,
      amount: 17.5,
      amountOrPercentage: 3.5,
      percentage: 3.5,
      chargeCalculationType: { id: 6, value: '% Amount' }
    };
    component.chargesDataSource = [handlingCharge];

    expect(component.chargeInputAmount(handlingCharge)).toBe(3.5);
    expect(component.isPercentageCharge(handlingCharge)).toBe(true);

    component.chargesDataSource = [withLoanChargeInputAmount(handlingCharge, 4)];

    expect(component.loansAccountCharges.charges[0].amountOrPercentage).toBe(4);
    expect(component.chargeInputAmount(component.loansAccountCharges.charges[0])).toBe(4);
  });
});
