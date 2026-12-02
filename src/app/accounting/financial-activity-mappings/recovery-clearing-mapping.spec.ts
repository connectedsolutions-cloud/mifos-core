import { UntypedFormBuilder } from '@angular/forms';
import { of } from 'rxjs';
import { CreateFinancialActivityMappingComponent } from './create-financial-activity-mapping/create-financial-activity-mapping.component';
import { EditFinancialActivityMappingComponent } from './edit-financial-activity-mapping/edit-financial-activity-mapping.component';

const options = {
  assetAccountOptions: [{ id: 10, name: 'Cash' }],
  liabilityAccountOptions: [{ id: 20, name: 'Recovery clearing' }],
  equityAccountOptions: [{ id: 30, name: 'Equity' }]
};

describe('Recovery clearing financial mapping', () => {
  it('offers liability accounts when creating recovery clearing without changing asset roles', () => {
    const route = {
      data: of({ financialActivityAccountsTemplate: { glAccountOptions: options, financialActivityOptions: [] } })
    };
    const component = new CreateFinancialActivityMappingComponent(
      new UntypedFormBuilder(),
      {} as any,
      route as any,
      {} as any
    );
    component.ngOnInit();
    component.financialActivityMappingForm.get('financialActivityId').setValue(203);
    expect(component.glAccountData).toEqual(options.liabilityAccountOptions);
    component.financialActivityMappingForm.get('financialActivityId').setValue(100);
    expect(component.glAccountData).toEqual(options.assetAccountOptions);
  });

  it('loads an existing recovery mapping with the liability selector', () => {
    const route = {
      data: of({
        financialActivityAccountAndTemplate: {
          id: 1,
          financialActivityData: { id: 203 },
          glAccountData: { id: 20 },
          glAccountOptions: options,
          financialActivityOptions: []
        }
      })
    };
    const component = new EditFinancialActivityMappingComponent(
      new UntypedFormBuilder(),
      {} as any,
      route as any,
      {} as any
    );
    component.ngOnInit();
    expect(component.glAccountData).toEqual(options.liabilityAccountOptions);
    expect(component.financialActivityMappingForm.value).toEqual({ financialActivityId: 203, glAccountId: 20 });
  });
});
