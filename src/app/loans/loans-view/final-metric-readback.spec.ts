import { GeneralTabComponent } from './general-tab/general-tab.component';
import { RepaymentScheduleTabComponent } from './repayment-schedule-tab/repayment-schedule-tab.component';

describe('Final migration metric native readback', () => {
  it('displays corrected principal, paid interest, fees and mora from the ordinary loan summary', () => {
    const component = Object.create(GeneralTabComponent.prototype) as GeneralTabComponent;
    component.loanDetails = {
      summary: {
        totalPrincipal: 200,
        principalAdjustments: 20,
        principalPaid: 80,
        principalOutstanding: 140,
        principalOverdue: 30,
        interestPaid: 40,
        interestOutstanding: 20,
        feeChargesPaid: 10,
        feeChargesOutstanding: 5,
        penaltyChargesOutstanding: 7
      }
    } as any;
    component.setloanSummaryTableData();
    const rows = component.loanSummaryTableData as any[];
    expect(rows.find((row) => row.property === 'Principal')).toMatchObject({
      adjustment: 20,
      paid: 80,
      outstanding: 140,
      overdue: 30
    });
    expect(rows.find((row) => row.property === 'Interest').paid).toBe(40);
    expect(rows.find((row) => row.property === 'Fees')).toMatchObject({ paid: 10, outstanding: 5 });
    expect(rows.find((row) => row.property === 'Penalties').outstanding).toBe(7);
  });

  it('keeps the opening correction row and remaining installments in schedule display/export data', () => {
    const component = Object.create(RepaymentScheduleTabComponent.prototype) as RepaymentScheduleTabComponent;
    component.editCache = {};
    component.repaymentScheduleDetails = {
      periods: [
        { period: 1, principalDue: 80, principalPaid: 80, interestDue: 60, interestPaid: 40, totalDueForPeriod: 162 },
        { period: 2, principalDue: 140, principalPaid: 0, totalDueForPeriod: 150 }
      ]
    } as any;
    component.updateEditCache();
    expect(component.listOfData).toHaveLength(2);
    expect(component.listOfData[0]).toMatchObject({ period: 1, principalPaid: 80, interestPaid: 40 });
    expect(component.totalRepaymentExpected).toBe(312);
  });
  it('retains the future forecast separately without adding it to current collectible totals', () => {
    const component = Object.create(RepaymentScheduleTabComponent.prototype) as RepaymentScheduleTabComponent;
    component.editCache = {};
    component.repaymentScheduleDetails = {
      periods: [
        {
          period: 1,
          principalDue: 100,
          interestDue: 6.03,
          interestOriginalDue: 5.6,
          interestForecast: 0,
          totalDueForPeriod: 106.03
        },
        {
          period: 2,
          principalDue: 90,
          interestDue: 0,
          interestOriginalDue: 0,
          interestForecast: 7.63,
          totalDueForPeriod: 90
        }
      ]
    } as any;
    component.updateEditCache();
    expect(component.listOfData[1]).toMatchObject({ interestDue: 0, interestForecast: 7.63 });
    expect(component.editCache[2].data.interestForecast).toBe(7.63);
    expect(component.totalRepaymentExpected).toBeCloseTo(196.03);
  });
});
