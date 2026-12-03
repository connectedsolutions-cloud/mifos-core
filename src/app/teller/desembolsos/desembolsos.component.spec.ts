import { of, Subject } from 'rxjs';
import { DesembolsosComponent } from './desembolsos.component';

jest.mock('app/core/utils/open-app-route', () => ({ openAppRouteInNewTab: jest.fn() }));
import { openAppRouteInNewTab } from 'app/core/utils/open-app-route';

describe('Cashier pending loan disbursements', () => {
  let component: DesembolsosComponent;
  let pending: Subject<any>;
  let http: any;
  const loans = [
    {
      id: 544,
      accountNo: '000000544',
      externalId: 'C01-R5-A',
      clientId: 1046,
      clientName: 'Test client',
      principal: 500,
      netDisbursalAmount: 480.22
    },
    {
      id: 545,
      accountNo: '000000545',
      externalId: 'C01-R5-B',
      clientId: 1046,
      clientName: 'Test client',
      principal: 700,
      netDisbursalAmount: 672.32
    }
  ];
  function load(items: any[]) {
    component.loadDisbursementsForDate(new Date('2026-12-03T12:00:00Z'));
    pending.next({ pageItems: items });
  }
  beforeEach(() => {
    pending = new Subject();
    http = { get: jest.fn((url: string) => (url === '/loans/refinancing-payouts' ? of([]) : pending)) };
    component = new DesembolsosComponent(
      http,
      { getCredentials: () => ({ officeId: 1 }) } as any,
      {} as any,
      {} as any
    );
    jest.clearAllMocks();
  });
  it('keeps both C01 loans distinct and shows net cash including withheld tax', () => {
    load(loans);
    expect(
      component.disbursements.map((x) => [
        x.id,
        x.accountNo,
        x.approvedNetDisbursalAmount
      ])
    ).toEqual([
      [
        '544',
        '000000544',
        480.22
      ],
      [
        '545',
        '000000545',
        672.32
      ]

    ]);
    const params = http.get.mock.calls.find((x: any[]) => x[0] === '/loans/pending-disbursements')[1].params;
    expect(params.get('current_office_id')).toBe('1');
    expect(params.get('fromDate')).toBe('2026-12-03');
  });
  it('searches exact or partial account and external reference without confusing shared client', () => {
    load(loans);
    for (const query of [
      '544',
      '000000544',
      'r5-a'
    ]) {
      component.searchFilter = query;
      component.applyFilter();
      expect(component.filteredDisbursements.map((x) => x.id)).toEqual(['544']);
    }
    component.searchFilter = '1046';
    component.applyFilter();
    expect(component.filteredDisbursements).toHaveLength(2);
  });
  it('never replaces missing or invalid net cash with gross principal and preserves zero', () => {
    load(
      [
        undefined,
        null,
        NaN,
        -1,
        0
      ].map((netDisbursalAmount, id) => ({ id, principal: 700, netDisbursalAmount }))
    );
    expect(component.disbursements.map((x) => x.approvedNetDisbursalAmount)).toEqual([
      null,
      null,
      null,
      null,
      0
    ]);
  });
  it('uses only complete undistributed net tranche details as a legacy fallback', () => {
    load([
      { id: 1, principal: 700, disbursementDetails: [
          { netDisbursalAmount: 100, actualDisbursementDate: [
              2026,
              12,
              1
            ] },
          { netDisbursalAmount: 280 },
          { netDisbursalAmount: 300 }] },
      { id: 2, principal: 700, disbursementDetails: [
          { netDisbursalAmount: 200 },
          {}
        ] },
      { id: 3, netDisbursalAmount: 480.22, disbursementDetails: [{ netDisbursalAmount: 500 }] }
    ]);
    expect(component.disbursements.map((x) => x.approvedNetDisbursalAmount)).toEqual([
      580,
      null,
      480.22
    ]);
  });
  it('opens the selected loan using the loan ID rather than the client ID', () => {
    load(loans);
    component.onDisbursementClick(component.disbursements[0]);
    expect(openAppRouteInNewTab).toHaveBeenCalledWith(expect.anything(), expect.anything(), [
      '/clients',
      '1046',
      'loans-accounts',
      '544',
      'general'
    ]);
  });
  it('exposes server configured cash/noncash methods and retains unknown explicitly', () => {
    load([
      { ...loans[0], disbursalMethodPaymentTypeName: 'Cash Payment', disbursalMethodIsCashPayment: true },
      { ...loans[1], disbursalMethodPaymentTypeName: 'Money Transfer', disbursalMethodIsCashPayment: false },
      { id: 1, principal: 100, netDisbursalAmount: 90 }
    ]);
    expect(component.disbursements.map((x) => x.isCashPayment)).toEqual([
      true,
      false,
      null
    ]);
    component.searchFilter = 'transfer';
    component.applyFilter();
    expect(component.filteredDisbursements.map((x) => x.id)).toEqual(['545']);
  });
});
