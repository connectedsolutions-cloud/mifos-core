import { ActivatedRouteSnapshot } from '@angular/router';

/** Rerun the parent resolver after a completed lending mutation, while retaining fresh data when tabs remove the marker. */
export function refreshLoanAfterMutation(from: ActivatedRouteSnapshot, to: ActivatedRouteSnapshot): boolean {
  const marker = to.queryParamMap.get('loanRefresh');
  return (
    from.paramMap.get('loanId') !== to.paramMap.get('loanId') ||
    (marker !== null && marker !== from.queryParamMap.get('loanRefresh'))
  );
}
