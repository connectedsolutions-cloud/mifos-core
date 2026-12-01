import { of, Subject, throwError } from 'rxjs';
import { LoanDisbursalComponent } from './loan-disbursal.component';

describe('Task list committee readiness review', () => {
  let component: LoanDisbursalComponent;
  let tasks: any;
  const ready = {
    id: 1,
    accountNo: '01',
    status: { waitingForDisbursal: true },
    committeeFundingReadiness: 'READY_AT_CASHIER'
  };
  beforeEach(() => {
    tasks = { getAllLoansToBeDisbursed: jest.fn(() => of({ pageItems: [ready] })) };
    component = new LoanDisbursalComponent(
      { data: of({ loansData: { pageItems: [ready] } }) } as any,
      { open: jest.fn() } as any,
      {} as any,
      {} as any,
      {} as any,
      tasks
    );
  });
  it('uses exact server readiness filtering and clears old selections', () => {
    component.selection.select(ready);
    component.filterFunding('READY_AT_CASHIER');
    expect(tasks.getAllLoansToBeDisbursed).toHaveBeenCalledWith('READY_AT_CASHIER');
    expect(component.selection.hasValue()).toBe(false);
    expect(component.displayedColumns).toContain('committeeFundingReadiness');
  });
  it('ignores results for an older filter and fails closed on a list error', () => {
    const first = new Subject<any>();
    const second = new Subject<any>();
    tasks.getAllLoansToBeDisbursed.mockReturnValueOnce(first).mockReturnValueOnce(second);
    component.filterFunding('PREPARED');
    component.filterFunding('REVERSED');
    first.next({ pageItems: [ready] });
    expect(component.fundingLoading).toBe(true);
    second.next({ pageItems: [] });
    expect(component.dataSource.data).toEqual([]);
    tasks.getAllLoansToBeDisbursed.mockReturnValueOnce(throwError(() => new Error('offline')));
    component.filterFunding('READY_AT_CASHIER');
    expect(component.fundingLoadFailed).toBe(true);
    expect(component.dataSource.data).toEqual([]);
  });
});
