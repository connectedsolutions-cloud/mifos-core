import {
  balloonNavigationMarker,
  findLoanNavigationGroup,
  hasLoanSectionPermission,
  loanNavigationGroups
} from './loan-navigation.model';

describe('Loan navigation inventory', () => {
  const loan: any = {
    status: { active: true },
    clientId: 1,
    transactions: [],
    charges: [],
    collateral: [],
    loanTermVariations: [],
    overdueCharges: [{}],
    originalSchedule: {},
    multiDisburseLoan: true,
    enableIncomeCapitalization: true,
    enableBuyDownFee: true,
    isLoanProductLinkedToFloatingRate: true,
    isTopup: true
  };
  const tables = [
    'credesal_loan_mora_terms',
    'credesal_loan_legacy_timeline',
    'custom_table',
    'credesal_loan_staff_assignment'
  ].map((registeredTableName) => ({ registeredTableName }));

  it('retains every original subsection exactly once, with eight ordered destinations', () => {
    const groups = loanNavigationGroups(loan, tables);
    expect(groups.map((group) => group.id)).toEqual([
      'summary',
      'history',
      'schedule',
      'details',
      'balloons',
      'charges',
      'file',
      'management'
    ]);
    const paths = groups.flatMap((group) => group.sections.map((section) => section.path));
    const original = [
      'general',
      'history',
      'accountdetail',
      'original-schedule',
      'repayment-schedule',
      'transactions',
      'deferred-income',
      'buy-down-fees',
      'delinquencytags',
      'loan-collateral',
      'loan-tranche-details',
      'term-variations',
      'overdue-charges',
      'floating-interest-rates',
      'charges',
      'loan-reschedules',
      'loan-documents',
      'notes',
      'standing-instruction',
      'external-asset-owner',
      'datatables/credesal_loan_mora_terms',
      'datatables/credesal_loan_legacy_timeline',
      'datatables/custom_table'
    ];
    for (const path of original) {
      expect(paths.filter((item) => item === path)).toHaveLength(1);
    }
    expect(paths).not.toContain('datatables/credesal_loan_staff_assignment');
    expect(findLoanNavigationGroup(groups, 'transactions/export')?.id).toBe('history');
    expect(findLoanNavigationGroup(groups, 'datatables/credesal_loan_mora_terms')?.id).toBe('details');
    expect(findLoanNavigationGroup(groups, 'refinancing')?.id).toBe('management');
  });

  it('keeps product and lifecycle visibility conditions, including truthy empty arrays', () => {
    const groups = loanNavigationGroups({ status: { closed: true }, loanTermVariations: [], charges: [] });
    const paths = groups.flatMap((group) => group.sections.map((section) => section.path));
    expect(paths).toContain('loan-reschedules');
    expect(paths).toContain('term-variations');
    expect(paths).toContain('charges');
    for (const path of [
      'delinquencytags',
      'transactions',
      'original-schedule',
      'external-asset-owner',
      'overdue-charges',
      'refinancing'
    ]) {
      expect(paths).not.toContain(path);
    }
    expect(groups.some((group) => group.id === 'management')).toBe(false);
  });

  it('retains permission metadata and visible entries without granting sibling permissions', () => {
    const groups = loanNavigationGroups(loan, tables);
    const notes = groups.find((group) => group.id === 'file')!.sections.find((section) => section.path === 'notes')!;
    expect(notes.permission).toBe('READ_LOANNOTE');
    expect(hasLoanSectionPermission(['READ_LOAN'], notes.permission)).toBe(false);
    expect(hasLoanSectionPermission(['READ_credesal_loan_mora_terms'], 'READ_credesal_loan_legacy_timeline')).toBe(
      false
    );
    expect(hasLoanSectionPermission(['ALL_FUNCTIONS_READ'], notes.permission)).toBe(true);
    expect(hasLoanSectionPermission(['ALL_FUNCTIONS_READ'], 'UPDATE_LOANNOTE')).toBe(false);
    expect(hasLoanSectionPermission(['ALL_FUNCTIONS'], 'UPDATE_LOANNOTE')).toBe(true);
    expect(hasLoanSectionPermission([], notes.permission)).toBe(false);
  });

  it('marks the balloon tab by the most actionable payment', () => {
    expect(balloonNavigationMarker([])).toBeNull();
    expect(
      balloonNavigationMarker([
        { status: 'SUBMITTED' },
        { status: 'EXECUTED', outstanding: { principal: 10 } }])
    ).toBe('pending');
    expect(balloonNavigationMarker([{ status: 'EXECUTED', outstanding: { principal: 10, interest: 0 } }])).toBe(
      'applied'
    );
    expect(
      balloonNavigationMarker([
        { status: 'EXECUTED', outstanding: { principal: 0, interest: 0, fee: 0, penalty: 0 } },
        { status: 'REVERSED' }])
    ).toBe('closed');
    expect(balloonNavigationMarker([{ status: 'CANCELLED' }])).toBe('closed');
    expect(balloonNavigationMarker([{ status: 'REJECTED' }])).toBe('closed');
  });
});
