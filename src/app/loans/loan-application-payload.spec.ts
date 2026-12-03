import { LoansService } from './loans.service';
import { loanChargeInputAmount } from './loan-application-payload';

describe('loan application payload', () => {
  const dates = { formatDate: (value: any) => (value ? String(value) : null) };
  const service = new LoansService({} as any, {} as any, dates as any);

  function account(overrides: Record<string, any> = {}): any {
    return {
      principalAmount: 500,
      expectedDisbursementDate: '03 December 2026',
      submittedOnDate: '01 December 2026',
      interestChargedFromDate: null,
      repaymentsStartingFromDate: null,
      interestRatePerPeriod: 5,
      multiDisburseLoan: false,
      disbursementData: [
        {
          id: 9,
          expectedDisbursementDate: '03 December 2026',
          principal: 500,
          netDisbursalAmount: 482.5
        }
      ],
      interestCalculationPeriodType: 1,
      allowPartialPeriodInterestCalculation: true,
      allowFullTermForTranche: true,
      charges: [],
      collateral: [],
      ...overrides
    };
  }

  const individualTemplate = {
    clientId: 1046,
    loanScheduleType: { code: 'PROGRESSIVE' },
    multiDisburseLoan: true
  };

  it.each(
    [
      1,
      2,
      3,
      4,
      5,
      6,
      7,
      8
    ].flatMap((methodId) => [
      [
        methodId,
        false
      ],
      [
        methodId,
        true
      ]

    ])
  )('preserves payout method %s on create/edit (update=%s)', (methodId, forUpdate) => {
    const payload = service.buildLoanRequestPayload(
      account({ disbursalMethodPaymentTypeId: methodId }),
      individualTemplate,
      [],
      'es',
      'dd MMMM yyyy',
      forUpdate as boolean
    );
    expect(payload.disbursalMethodPaymentTypeId).toBe(methodId);
  });

  it('submits a saved percentage instead of the calculated charge amount', () => {
    expect(
      loanChargeInputAmount({
        amount: 17.5,
        amountOrPercentage: 3.5,
        percentage: 3.5,
        chargeCalculationType: { id: 6 }
      })
    ).toBe(3.5);

    const payload = service.buildLoanRequestPayload(
      account({
        charges: [
          {
            id: 851,
            chargeId: 5,
            amount: 17.5,
            amountOrPercentage: 3.5,
            chargeCalculationType: { id: 6 },
            feeInterval: 1,
            feeOnMonthDay: '01 January'
          }
        ]
      }),
      individualTemplate,
      [],
      'es',
      'dd MMMM yyyy',
      true
    );

    expect(payload.charges).toEqual([
      {
        id: 851,
        chargeId: 5,
        amount: 3.5,
        feeInterval: 1,
        feeOnMonthDay: '01 January'
      }
    ]);
    expect(payload.interestRatePerPeriod).toBe(5);
    expect(payload.expectedDisbursementDate).toBe('03 December 2026');
  });

  it('submits flat charge money and a product charge rate that has no calculated amount', () => {
    expect(loanChargeInputAmount({ amount: 25, chargeCalculationType: { id: 1 } })).toBe(25);
    expect(loanChargeInputAmount({ amount: 3.5, chargeCalculationType: { id: 6 } })).toBe(3.5);
  });

  it('sends stored collateral identifiers and omits calculated totals', () => {
    const payload = service.buildLoanRequestPayload(
      account({
        collateral: [
          {
            id: 4,
            clientCollateralId: 9,
            quantity: 2,
            valuationId: 7,
            total: 100,
            totalCollateral: 100,
            pledgedValue: 80,
            eligibleValue: 70
          },
          { type: { collateralId: 11 }, value: 1 }
        ]
      }),
      individualTemplate,
      [],
      'es',
      'dd MMMM yyyy',
      true
    );

    expect(payload.collateral).toEqual([
      { id: 4, clientCollateralId: 9, quantity: 2, valuationId: 7 },
      { clientCollateralId: 11, quantity: 1 }
    ]);
    expect(payload.collateral[0].total).toBeUndefined();
    expect(payload.collateral[0].pledgedValue).toBeUndefined();
  });

  it('omits disbursement rows for a single disbursement loan', () => {
    const payload = service.buildLoanRequestPayload(account(), individualTemplate, [], 'es', 'dd MMMM yyyy', true);

    expect(payload.disbursementData).toBeUndefined();
  });

  it('keeps the tranche id and principal for a multi-disbursement loan', () => {
    const payload = service.buildLoanRequestPayload(
      account({ multiDisburseLoan: true }),
      individualTemplate,
      [],
      'es',
      'dd MMMM yyyy',
      true
    );

    expect(payload.disbursementData).toEqual([
      { id: 9, expectedDisbursementDate: '03 December 2026', principal: 500 }]);
    expect(payload.disbursementData[0].netDisbursalAmount).toBeUndefined();
  });

  it('omits full-term tranche on update and keeps it when creating a progressive multi-disburse loan', () => {
    const progressive = account({ multiDisburseLoan: true });

    const updatePayload = service.buildLoanRequestPayload(
      progressive,
      individualTemplate,
      [],
      'es',
      'dd MMMM yyyy',
      true
    );
    const createPayload = service.buildLoanRequestPayload(
      progressive,
      individualTemplate,
      [],
      'es',
      'dd MMMM yyyy',
      false
    );

    expect(updatePayload.allowFullTermForTranche).toBeUndefined();
    expect(createPayload.allowFullTermForTranche).toBe(true);
  });

  it('derives a group loan type instead of forcing individual', () => {
    const payload = service.buildLoanRequestPayload(
      account(),
      { group: { id: 3 }, loanScheduleType: { code: 'CUMULATIVE' } },
      [],
      'es',
      'dd MMMM yyyy',
      true
    );

    expect(payload.loanType).toBe('group');
    expect(payload.groupId).toBe(3);
    expect(payload.clientId).toBeUndefined();
  });
});
