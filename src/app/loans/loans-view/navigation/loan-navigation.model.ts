/** Group existing routes without changing resolver ancestry or action links. */
export interface LoanNavigationSection {
  path: string;
  label: string;
  permission?: string;
}
export interface LoanNavigationGroup {
  id: string;
  label: string;
  sections: LoanNavigationSection[];
}

export function hasLoanSectionPermission(permissions: string[], permission?: string): boolean {
  return (
    !permission ||
    permissions.includes('ALL_FUNCTIONS') ||
    permissions.includes(permission) ||
    (permission.startsWith('READ_') && permissions.includes('ALL_FUNCTIONS_READ'))
  );
}

export function loanNavigationGroups(loan: any, datatables: any[] = []): LoanNavigationGroup[] {
  const status = loan?.status || {};
  const section = (path: string, label: string, permission?: string): LoanNavigationSection => ({
    path,
    label,
    permission
  });
  const details = [
    section('identity', 'loanNavigation.identity'),
    section('accountdetail', 'loanNavigation.conditions')];
  const custom: LoanNavigationSection[] = [];
  for (const table of datatables) {
    const name = table.registeredTableName;
    if (name === 'credesal_loan_staff_assignment') {
      continue;
    }
    const item = section(
      'datatables/' + name,
      name === 'credesal_loan_mora_terms'
        ? 'loanNavigation.moraTerms'
        : name === 'credesal_loan_legacy_timeline'
          ? 'loanNavigation.sourceHistory'
          : name,
      'READ_' + name
    );
    ([
      'credesal_loan_mora_terms',
      'credesal_loan_legacy_timeline'
    ].includes(name) ? details : custom).push(item);
  }
  if (loan?.loanTermVariations) {
    details.push(section('term-variations', 'labels.inputs.Term Variations'));
  }
  if (status.active || status.closed || status.overpaid) {
    details.push(section('loan-reschedules', 'labels.inputs.Loan Reschedules'));
  }
  if (loan?.collateral) {
    details.push(section('loan-collateral', 'labels.inputs.Loan Collateral Details'));
  }
  if (loan?.multiDisburseLoan) {
    details.push(section('loan-tranche-details', 'labels.inputs.Loan Tranche Details'));
  }
  if (loan?.isLoanProductLinkedToFloatingRate) {
    details.push(section('floating-interest-rates', 'labels.inputs.Floating Interest Rates'));
  }

  const history = [section('history', 'loanNavigation.chronology')];
  if (loan?.transactions) {
    history.push(section('transactions', 'labels.inputs.Transactions'));
  }
  if (status.active) {
    history.push(section('delinquencytags', 'loanNavigation.delinquency'));
  }
  const schedule = [section('repayment-schedule', 'loanNavigation.currentSchedule')];
  if (loan?.originalSchedule) {
    schedule.push(section('original-schedule', 'labels.inputs.Original Schedule'));
  }
  const charges: LoanNavigationSection[] = [];
  if (loan?.charges) {
    charges.push(section('charges', 'labels.inputs.Charges'));
  }
  if (loan?.overdueCharges?.length) {
    charges.push(section('overdue-charges', 'labels.inputs.Overdue Charges'));
  }
  if (loan?.enableIncomeCapitalization) {
    charges.push(section('deferred-income', 'labels.inputs.Deferred income'));
  }
  if (loan?.enableBuyDownFee) {
    charges.push(section('buy-down-fees', 'labels.heading.Buy Down Fees'));
  }
  const management: LoanNavigationSection[] = [];
  if (loan?.clientId) {
    management.push(section('standing-instruction', 'loanNavigation.collectionInstructions'));
  }
  if (loan?.isTopup) {
    management.push(section('refinancing', 'labels.inputs.Refinancing operation'));
  }
  if (status.active) {
    management.push(section('external-asset-owner', 'labels.inputs.External Asset Owner'));
  }
  management.push(...custom);
  return [
    { id: 'summary', label: 'loanNavigation.summary', sections: [section('general', 'loanNavigation.summary')] },
    { id: 'history', label: 'loanNavigation.history', sections: history },
    { id: 'schedule', label: 'loanNavigation.schedule', sections: schedule },
    { id: 'details', label: 'labels.inputs.Account Details', sections: details },
    { id: 'balloons', label: 'balloon.tab', sections: [section('balloons', 'balloon.tab')] },
    { id: 'charges', label: 'loanNavigation.charges', sections: charges },
    { id: 'file', label: 'loanNavigation.file', sections: [
        section('loan-documents', 'labels.inputs.Loan Documents'),
        section('notes', 'labels.inputs.Notes', 'READ_LOANNOTE')] },
    { id: 'management', label: 'loanNavigation.management', sections: management }
  ].filter((group) => group.sections.length > 0);
}

export type BalloonNavigationMarker = 'pending' | 'applied' | 'closed';

/** Pending approval outranks an open applied balloon, which outranks a closed one. */
export function balloonNavigationMarker(
  operations:
    | { status?: string; outstanding?: Partial<Record<'principal' | 'interest' | 'fee' | 'penalty', number>> }[]
    | null
    | undefined
): BalloonNavigationMarker | null {
  const list = operations || [];
  if (list.some((operation) => operation.status === 'SUBMITTED')) return 'pending';
  const executed = list.filter((operation) => operation.status === 'EXECUTED');
  if (executed.some((operation) => balloonOutstanding(operation) > 0)) return 'applied';
  if (
    executed.length ||
    list.some((operation) => [
        'REVERSED',
        'REJECTED',
        'CANCELLED'
      ].includes(operation.status || ''))
  ) {
    return 'closed';
  }
  return null;
}

function balloonOutstanding(operation: {
  outstanding?: Partial<Record<'principal' | 'interest' | 'fee' | 'penalty', number>>;
}): number {
  const outstanding = operation.outstanding;
  if (!outstanding) return 0;
  const keys = [
    'principal',
    'interest',
    'fee',
    'penalty'
  ] as const;
  return keys.reduce((sum, key) => sum + Number(outstanding[key] || 0), 0);
}

/** Export and nested action routes keep their owning subsection highlighted. */
export function findLoanNavigationGroup(groups: LoanNavigationGroup[], path: string): LoanNavigationGroup | undefined {
  return groups.find((group) =>
    group.sections.some((section) => path === section.path || path.startsWith(section.path + '/'))
  );
}
