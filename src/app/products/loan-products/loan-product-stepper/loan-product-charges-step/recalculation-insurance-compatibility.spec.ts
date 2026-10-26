import { UntypedFormControl } from '@angular/forms';

import { ChargesFilterPipe } from '../../../../pipes/charges-filter.pipe';
import { LoanProductChargesStepComponent } from './loan-product-charges-step.component';

describe('Loan product recalculation and insurance compatibility', () => {
  const insurance = {
    id: 3,
    name: 'Debt insurance',
    currency: { code: 'USD' },
    chargeCalculationType: { id: 8, value: '% Opening outstanding principal' },
    chargeTimeType: { id: 8, code: 'chargeTimeType.instalmentFee' },
    amount: 0.06
  };

  it('keeps opening-principal insurance selectable and submits it on a recalculating product', () => {
    const component = new LoanProductChargesStepComponent({} as any, {} as any);
    component.currencyCode = new UntypedFormControl('USD');
    component.multiDisburseLoan = new UntypedFormControl(false);
    component.loanProductsTemplate = {
      isInterestRecalculationEnabled: true,
      chargeOptions: [insurance],
      penaltyOptions: [],
      charges: []
    };
    component.ngOnInit();
    const available = new ChargesFilterPipe().transform(component.chargeData, [], 'USD', false);
    expect(available).toEqual([insurance]);
    component.addCharge({ value: available[0] });
    expect(component.loanProductCharges.charges).toEqual([insurance]);
  });

  it('retains currency and duplicate-charge filtering', () => {
    const filter = new ChargesFilterPipe();
    expect(filter.transform([insurance], [], 'EUR', false)).toEqual([]);
    expect(filter.transform([insurance], [insurance], 'USD', false)).toEqual([]);
  });
});
