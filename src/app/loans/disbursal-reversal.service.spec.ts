import {
  canShowCommitteeReversal,
  fundingReviewCsv,
  businessDateIso,
  reversalBlockerKey
} from './disbursal-reversal.service';

describe('Committee reversal menu visibility', () => {
  const ready: any = { available: true, manualReviewRequired: false, readiness: 'READY_AT_CASHIER' };
  it('shows only a server-confirmed funded Approved allocation', () => {
    expect(canShowCommitteeReversal(true, ready)).toBe(true);
    expect(canShowCommitteeReversal(false, ready)).toBe(false);
    expect(canShowCommitteeReversal(true, null)).toBe(false);
  });
  it.each([
    'PREPARED',
    'REVERSED'
  ])('hides %s allocations', (readiness) => {
    expect(canShowCommitteeReversal(true, { ...ready, readiness } as any)).toBe(false);
  });
  it('never infers ownership from committee membership or a legacy preparation', () => {
    expect(canShowCommitteeReversal(true, { ...ready, available: false })).toBe(false);
    expect(canShowCommitteeReversal(true, { ...ready, manualReviewRequired: true })).toBe(false);
  });
});

describe('Funding review data', () => {
  it('formats business dates independently of Intl/browser locale', () => {
    expect(businessDateIso(new Date(2026, 0, 2))).toBe('2026-01-02');
  });
  it('exports native status separately from readiness and escapes CSV cells', () => {
    const csv = fundingReviewCsv([
      {
        id: 5,
        accountNo: '=FORMULA',
        loanProductName: 'A,"B"',
        status: { value: 'Approved' },
        committeeFundingReadiness: 'READY_AT_CASHIER'
      }
    ]);
    expect(csv).toContain('"nativeStatus","committeeFundingReadiness"');
    expect(csv).toContain('"\'=FORMULA"');
    expect(csv).toContain('"A,""B"""');
    expect(csv).toContain('"Approved","READY_AT_CASHIER"');
  });
  it('provides readable blocker keys and a safe fallback for future codes', () => {
    expect(reversalBlockerKey('disbursalUndo', 'later.activity.transaction.73')).toBe(
      'disbursalUndo.blockers.later_activity_transaction'
    );
    expect(reversalBlockerKey('committeeFunding', 'new.code')).toBe('committeeFunding.blocked');
  });
});
