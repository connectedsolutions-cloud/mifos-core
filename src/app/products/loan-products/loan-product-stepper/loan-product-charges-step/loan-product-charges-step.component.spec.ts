import { UntypedFormControl } from '@angular/forms';

import { LoanProductChargesStepComponent } from './loan-product-charges-step.component';

describe('LoanProductChargesStepComponent daily mora', () => {
  it('offers the custom daily mora penalty in the product overdue-charge selector', () => {
    const component = new LoanProductChargesStepComponent({} as any, {} as any);
    component.currencyCode = new UntypedFormControl('USD');
    component.multiDisburseLoan = new UntypedFormControl(false);
    component.loanProductsTemplate = {
      chargeOptions: [],
      penaltyOptions: [
        { id: 5, chargeTimeType: { code: 'chargeTimeType.credesalDailyMora' } },
        { id: 6, chargeTimeType: { code: 'chargeTimeType.specifiedDueDate' } }
      ],
      charges: []
    };

    component.ngOnInit();

    expect(component.overdueChargeData.map((charge: any) => charge.id)).toEqual([5]);
  });
});
