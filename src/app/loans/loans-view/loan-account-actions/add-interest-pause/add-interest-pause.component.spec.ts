import { UntypedFormBuilder } from '@angular/forms';
import { AddInterestPauseComponent } from './add-interest-pause.component';

describe('AddInterestPauseComponent', () => {
  function createComponent(dataObject: any): AddInterestPauseComponent {
    const component = new AddInterestPauseComponent(
      new UntypedFormBuilder(),
      {} as any,
      { snapshot: { params: { loanId: '42' } } } as any,
      {} as any,
      {} as any,
      { businessDate: new Date(2026, 9, 20) } as any
    );
    component.dataObject = dataObject;
    component.ngOnInit();
    return component;
  }

  it('allows a Credesal pause to end after maturity and starts after business date', () => {
    const component = createComponent({
      loanScheduleType: { code: 'CUMULATIVE' },
      transactionProcessingStrategyCode: 'credesal-accrued-interest-first-strategy',
      interestType: { id: 0 },
      interestCalculationPeriodType: { id: 0 },
      timeline: { expectedMaturityDate: '2026-09-30' }
    });

    expect(component.maxDate).toBeNull();
    expect(component.minDate.getDate()).toBe(21);
    expect(component.interestPauseLoanForm.value.startDate).toEqual(component.minDate);
  });

  it('keeps the maturity limit for a progressive loan', () => {
    const component = createComponent({
      loanScheduleType: { code: 'PROGRESSIVE' },
      transactionProcessingStrategyCode: 'advanced-payment-allocation-strategy',
      timeline: { expectedMaturityDate: '2026-12-31' }
    });

    expect(component.maxDate).toEqual(new Date('2026-12-31'));
  });
});
