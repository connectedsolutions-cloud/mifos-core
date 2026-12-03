import { canAddInterestPause, isCredesalCumulativeInterestPauseLoan } from './credesal-interest-pause';

describe('interest pause eligibility', () => {
  it('allows the synced Credesal cumulative loan without recalculation', () => {
    const loan = {
      loanScheduleType: { code: 'CUMULATIVE' },
      transactionProcessingStrategyCode: 'credesal-accrued-interest-first-strategy',
      interestType: { id: 0 },
      interestCalculationPeriodType: { id: 0 },
      recalculateInterest: false
    };

    expect(isCredesalCumulativeInterestPauseLoan(loan)).toBe(true);
    expect(canAddInterestPause(loan)).toBe(true);
  });

  it('keeps the native progressive eligibility', () => {
    expect(canAddInterestPause({ loanScheduleType: { code: 'PROGRESSIVE' }, recalculateInterest: true })).toBe(true);
    expect(canAddInterestPause({ loanScheduleType: { code: 'PROGRESSIVE' }, recalculateInterest: false })).toBe(false);
  });

  it('does not offer the action to other cumulative strategies', () => {
    expect(
      canAddInterestPause({
        loanScheduleType: { code: 'CUMULATIVE' },
        transactionProcessingStrategyCode: 'mifos-standard-strategy'
      })
    ).toBe(false);
  });

  it('does not offer the action for a non-daily Credesal loan', () => {
    expect(
      canAddInterestPause({
        loanScheduleType: { code: 'CUMULATIVE' },
        transactionProcessingStrategyCode: 'credesal-accrued-interest-first-strategy',
        interestType: { id: 0 },
        interestCalculationPeriodType: { id: 1 }
      })
    ).toBe(false);
  });
});
