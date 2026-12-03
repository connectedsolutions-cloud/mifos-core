import {
  buildLoanHistory,
  collectPredecessorChain,
  groupLoanHistory,
  loanHistoryRail,
  presentLoanHistory
} from './loan-history.logic';

describe('loan history events', () => {
  const loan = {
    status: { closedObligationsMet: false },
    timeline: {
      submittedOnDate: [
        2024,
        3,
        1
      ],
      approvedOnDate: [
        2024,
        3,
        10
      ],
      actualDisbursementDate: [
        2024,
        3,
        18
      ]
    },
    transactions: [
      { id: 10, type: { id: 1, value: 'Disbursement' }, date: [
          2024,
          3,
          18
        ], amount: 4850 },
      { id: 11, type: { id: 10, value: 'Accrual' }, date: [
          2024,
          4,
          1
        ], amount: 40, interestPortion: 40 },
      { id: 12, type: { id: 2, value: 'Repayment' }, date: [
          2024,
          4,
          15
        ], amount: 210, principalPortion: 160, interestPortion: 38, penaltyChargesPortion: 12 },
      { id: 13, type: { id: 2, value: 'Repayment' }, date: [
          2024,
          5,
          20
        ], amount: 210, manuallyReversed: true, principalPortion: 210 },
      { id: 14, type: { id: 23, value: 'Goodwill Credit' }, date: [
          2024,
          6,
          12
        ], amount: 50, interestPortion: 50 },
      { id: 15, type: { id: 12, value: 'Initiate Transfer' }, date: [
          2024,
          6,
          1
        ], amount: 1 },
      { id: 16, type: { id: 44, value: 'Comité' }, date: [
          2024,
          3,
          18
        ], amount: 0 },
      { id: 17, type: { id: 46, value: 'Taxes' }, date: [
          2024,
          3,
          18
        ], amount: 8 },
      { id: 18, type: { id: 2, value: 'Repayment' }, date: [
          2024,
          7,
          15
        ], amount: 320, principalPortion: 280, interestPortion: 40 },
      {
        id: 19,
        type: { id: 2, value: 'Repayment' },
        date: new Date(2026, 10, 29),
        amount: 938.02,
        principalPortion: 900,
        interestPortion: 38.02
      },
      {
        id: 20,
        type: { id: 1, value: 'Disbursement' },
        date: [
          2026,
          11,
          30
        ],
        amount: 500,
        reversedOnDate: [
          2026,
          11,
          30
        ]
      }
    ],
    loanTermVariations: [
      { id: 3, termType: { value: 'interestPause' }, termVariationApplicableFrom: [
          2024,
          5,
          10
        ], dateValue: [
          2024,
          6,
          10
        ] }],
    repaymentSchedule: {
      periods: [
        { period: 1, dueDate: [
            2024,
            4,
            15
          ], totalOriginalDueForPeriod: 210, principalDue: 160, interestDue: 50, totalOutstandingForPeriod: 0 },
        { period: 2, dueDate: [
            2024,
            8,
            15
          ], totalOriginalDueForPeriod: 210, totalOutstandingForPeriod: 210 }
      ]
    },
    refinancingSettlements: [{ accountNo: '000099' }]
  };

  it('keeps the default story and leaves accruals, transfers, and zero comité rows out', () => {
    const events = buildLoanHistory({
      loan,
      delinquencyTags: [
        { id: 7, delinquencyRange: { classification: 'A2', minimumAgeDays: 30 }, addedOnDate: [
            2024,
            5,
            2
          ], liftedOnDate: [
            2024,
            6,
            1
          ] }],
      delinquencyActions: [{ id: 1, action: 'PAUSE', startDate: [
            2024,
            5,
            11
          ], endDate: [
            2024,
            5,
            20
          ] }],
      freezeHistory: [
        { id: 1, action: 'FREEZE', effectiveDate: [
            2024,
            5,
            21
          ], reason: 'Hold' },
        { id: 2, action: 'MORA_FREEZE', effectiveDate: [
            2024,
            5,
            22
          ] }
      ],
      accountStatusHistory: [
        { id: 9, status: 'FROZEN', action: 'SET', effectiveDate: [
            2024,
            5,
            21
          ] },
        { id: 10, status: 'BLOCKED', action: 'SET', effectiveDate: [
            2024,
            5,
            23
          ], reason: 'Review' }
      ],
      reschedules: [{ id: 4, timeline: { submittedOnDate: [
              2024,
              6,
              2
            ], approvedOnDate: [
              2024,
              6,
              3
            ] } }],
      balloons: {
        operations: [
          { id: 1, status: 'DRAFT', effectiveDate: '2024-06-01', name: 'Draft' },
          {
            id: 2,
            status: 'EXECUTED',
            effectiveDate: '2024-07-03',
            name: 'Global',
            repayments: [{ transactionId: 18 }]
          },
          { id: 3, status: 'REVERSED', effectiveDate: '2024-07-20', name: 'Undone' }
        ]
      }
    });

    const ids = events.map((event) => event.id);
    expect(ids).not.toContain('tx-11');
    expect(ids).not.toContain('tx-15');
    expect(ids).not.toContain('tx-16');
    expect(ids).toContain('tx-17');
    expect(ids).not.toContain('status-9');
    expect(ids).toContain('status-10');
    expect(ids).not.toContain('balloon-1');

    const repayment = events.find((event) => event.id === 'tx-12');
    expect(repayment?.portions).toEqual({ principal: 160, interest: 38, fee: 0, penalty: 12 });
    expect(events.find((event) => event.id === 'tx-13')?.reversed).toBe(true);
    expect(events.find((event) => event.id === 'tag-enter-7')).toMatchObject({
      alert: true,
      labelParams: { category: 'A2' }
    });
    expect(events.find((event) => event.id === 'tag-enter-7')?.detail).toBeNull();
    expect(ids).toEqual(
      expect.arrayContaining([
        'term-start-3',
        'term-end-3',
        'freeze-1',
        'freeze-2',
        'balloon-2',
        'balloon-3'
      ])
    );
    expect(events.find((event) => event.id === 'tx-18')?.labelKey).toBe('labels.inputs.Loan history balloon payment');
    expect(events.find((event) => event.id === 'balloon-3')?.reversed).toBe(true);
    expect(events.find((event) => event.id === 'tx-12')?.repayment).toBe(true);
    expect(events.find((event) => event.id === 'tx-19')).toMatchObject({
      repayment: true,
      amount: 938.02,
      date: [
        2026,
        11,
        29
      ]
    });
    expect(events.find((event) => event.id === 'tx-20')).toMatchObject({ reversed: false, amount: 500 });
    expect(events.find((event) => event.id === 'tx-20-reversal')).toMatchObject({
      reversed: true,
      amount: 500,
      labelKey: 'labels.inputs.Loan history disbursement reversed',
      date: [
        2026,
        11,
        30
      ]
    });
    expect(events.find((event) => event.id === 'tx-10')?.repayment).toBe(false);
    expect(events.find((event) => event.id === 'tx-10')?.detail).toBeNull();
    expect(events.find((event) => event.id === 'schedule-1')).toMatchObject({
      repayment: true,
      amount: 210,
      outstanding: 0,
      portions: { principal: 160, interest: 50, fee: 0, penalty: 0 }
    });
    expect(events.find((event) => event.id === 'schedule-2')).toMatchObject({
      repayment: true,
      amount: 210,
      outstanding: 210
    });
    expect(events.map((event) => event.iso)).toEqual([...events.map((event) => event.iso)].sort());

    const months = groupLoanHistory(events, 'es-MX');
    expect(months[0].label.toLowerCase()).toContain('marzo');
    expect(
      loanHistoryRail(loan, {
        operations: [{ status: 'EXECUTED', outstanding: { principal: 1240, interest: 0, fee: 0, penalty: 0 } }]
      })
    ).toEqual({
      nextDue: [
        2024,
        8,
        15
      ],
      nextAmount: 210,
      balloonAmount: 1240
    });
  });

  it('lists every closed loan in a refinance chain, oldest first', async () => {
    const chain = await collectPredecessorChain(
      {
        id: 30,
        clientId: 2,
        refinancingSettlements: [{ loanId: 20, accountNo: '000020', predecessorClientId: 2 }]
      },
      async (loanId) => {
        if (loanId === 20) {
          return {
            id: 20,
            clientId: 2,
            accountNo: '000020',
            refinancingSettlements: [{ loanId: 10, accountNo: '000010', predecessorClientId: 4 }]
          };
        }
        if (loanId === 10) {
          return { id: 10, clientId: 4, accountNo: '000010', refinancingSettlements: [] };
        }
        return null;
      }
    );

    expect(chain).toEqual([
      { loanId: 10, accountNo: '000010', clientId: 4 },
      { loanId: 20, accountNo: '000020', clientId: 2 }
    ]);
  });

  it('snaps today to the closest past event and keeps one date for the day', () => {
    const events = buildLoanHistory({
      loan: {
        status: {},
        timeline: {},
        transactions: [
          {
            id: 3,
            type: { id: 2, value: 'Repayment' },
            date: [
              2024,
              8,
              5
            ],
            amount: 50,
            manuallyReversed: true
          }
        ],
        repaymentSchedule: {
          periods: [
            {
              period: 1,
              dueDate: [
                2024,
                8,
                5
              ],
              totalOriginalDueForPeriod: 50,
              totalOutstandingForPeriod: 0
            },
            {
              period: 2,
              dueDate: [
                2024,
                9,
                5
              ],
              totalOriginalDueForPeriod: 50,
              totalOutstandingForPeriod: 20
            },
            {
              period: 3,
              dueDate: [
                2024,
                9,
                5
              ],
              totalOriginalDueForPeriod: 10,
              totalOutstandingForPeriod: 10
            }
          ]
        }
      },
      delinquencyTags: [
        {
          id: 1,
          delinquencyRange: { classification: 'NPA' },
          addedOnDate: [
            2024,
            9,
            18
          ]
        }
      ]
    });

    const blocks = presentLoanHistory(events, 'es-MX', new Date(2024, 7, 20));
    expect(blocks.map((block) => block.kind)).toEqual([
      'month',
      'today',
      'month'
    ]);
    const august = blocks[0];
    const september = blocks[2];
    if (august.kind !== 'month' || september.kind !== 'month' || blocks[1].kind !== 'today') {
      throw new Error('expected the August cut');
    }
    expect(blocks[1].open).toBe(true);
    const augustEvents = august.rows.filter((row) => row.kind === 'event');
    expect(augustEvents[0]).toMatchObject({
      showDate: true,
      card: 'paid',
      pillKey: 'labels.inputs.Loan history installment paid'
    });
    expect(augustEvents[0].dayLabel).toContain('ago');
    expect(augustEvents[1]).toMatchObject({
      showDate: false,
      card: 'alert',
      pillKey: 'labels.inputs.Loan history voided pill'
    });
    const septemberEvents = september.rows.filter((row) => row.kind === 'event');
    expect(septemberEvents[0]).toMatchObject({ showDate: true, card: 'pending' });
    expect(septemberEvents[1]).toMatchObject({ showDate: false, card: 'pending' });
    expect(septemberEvents[0].dot).toBe('pending');
    expect(septemberEvents[2]).toMatchObject({ card: 'alert', pillText: 'NPA' });
  });

  it('marks a closed loan with its own card and no pill', () => {
    const events = buildLoanHistory({
      loan: {
        status: { closedObligationsMet: true },
        timeline: { closedOnDate: [
            2024,
            8,
            15
          ] },
        transactions: []
      }
    });
    const blocks = presentLoanHistory(events, 'es-MX', new Date(2024, 8, 1));
    const rows = blocks.flatMap((block) => (block.kind === 'month' ? block.rows : []));
    const closed = rows.find((row) => row.kind === 'event' && row.event.id === 'life-closed');
    expect(closed).toMatchObject({
      card: 'closed',
      dot: 'closed',
      pillKey: null,
      pillTone: null
    });
  });
});
