import { UntypedFormBuilder } from '@angular/forms';
import { of } from 'rxjs';

import { CreateChargeComponent } from './create-charge.component';

describe('CreateChargeComponent daily mora', () => {
  it('sets a loan penalty and offers only the flat calculation type for a monthly mora rate', () => {
    const route = {
      data: of({
        chargesTemplate: {
          incomeOrLiabilityAccountOptions: { incomeAccountOptions: [], liabilityAccountOptions: [] }
        }
      })
    };
    const component = new CreateChargeComponent(
      new UntypedFormBuilder(),
      {} as any,
      route as any,
      {} as any,
      {} as any,
      {} as any
    );
    component.createChargeForm();
    component.chargeCalculationTypeData = [
      { id: 1 },
      { id: 2 },
      { id: 7 }];
    component.setConditionalControls();

    component.chargeForm.get('chargeAppliesTo')?.setValue(1);
    component.chargeForm.get('chargeTimeType')?.setValue(19);

    expect(component.chargeForm.get('penalty')?.value).toBe(true);
    expect(component.chargeForm.get('chargeCalculationType')?.value).toBe(1);
    expect(component.filteredChargeCalculationType().map((item: any) => item.id)).toEqual([1]);
  });
});
