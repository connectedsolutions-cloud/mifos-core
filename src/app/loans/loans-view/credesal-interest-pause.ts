import { LoanProducts } from 'app/products/loan-products/loan-products';

const CREDESAL_ACCRUED_INTEREST_STRATEGY = 'credesal-accrued-interest-first-strategy';

export function isCredesalCumulativeInterestPauseLoan(loan: any): boolean {
  return (
    loan?.loanScheduleType?.code === LoanProducts.LOAN_SCHEDULE_TYPE_CUMULATIVE &&
    loan?.transactionProcessingStrategyCode === CREDESAL_ACCRUED_INTEREST_STRATEGY &&
    loan?.interestType?.id === 0 &&
    loan?.interestCalculationPeriodType?.id === 0
  );
}

export function canAddInterestPause(loan: any): boolean {
  return (
    isCredesalCumulativeInterestPauseLoan(loan) ||
    (loan?.loanScheduleType?.code === LoanProducts.LOAN_SCHEDULE_TYPE_PROGRESSIVE && loan?.recalculateInterest === true)
  );
}
