import { convertToParamMap } from '@angular/router';
import { refreshLoanAfterMutation } from './loans-route-refresh';
const route = (id: string, marker?: string): any => ({
  paramMap: convertToParamMap({ loanId: id }),
  queryParamMap: convertToParamMap(marker ? { loanRefresh: marker } : {})
});
describe('Loan refresh after refinance mutation', () => {
  it('refetches for a new mutation marker or loan', () => {
    expect(refreshLoanAfterMutation(route('1'), route('1', 'new'))).toBe(true);
    expect(refreshLoanAfterMutation(route('1', 'old'), route('1', 'new'))).toBe(true);
    expect(refreshLoanAfterMutation(route('1'), route('2'))).toBe(true);
  });
  it('keeps the fresh parent data during ordinary tab navigation', () => {
    expect(refreshLoanAfterMutation(route('1', 'new'), route('1', 'new'))).toBe(false);
    expect(refreshLoanAfterMutation(route('1', 'new'), route('1'))).toBe(false);
    expect(refreshLoanAfterMutation(route('1'), route('1'))).toBe(false);
  });
});
