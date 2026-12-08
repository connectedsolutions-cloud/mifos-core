import { of, Subject, throwError } from 'rxjs';
import { FlowDetailComponent } from './flow-detail.component';
import { referenceBlocksFor } from './step-blocks/block-registry';

describe('Comité pending withdrawal bank selection', () => {
  let component: FlowDetailComponent;
  let treasury: any;
  let pending: any;
  let step: any;
  let banks: any[];
  function setup(references = '{}') {
    step = {
      id: 11,
      name: 'transferencia_cheque_boveda',
      status: 'open',
      responsableUserId: 9,
      references: JSON.stringify({ m_sesiones_comite: { id: 18 }, ...JSON.parse(references) })
    };
    banks = [{ id: 2, name: 'Bank A', currencyCode: 'USD' }];
    treasury = { getBankPicker: jest.fn(() => of(banks)), bankLabel: jest.fn() };
    pending = { getFlow: jest.fn(() => of({ steps: [step] })), completeStep: jest.fn(() => of({})) };
    component = new FlowDetailComponent(
      { snapshot: { paramMap: { get: () => '5' }, queryParamMap: { get: (): string | null => null } } } as any,
      { navigate: jest.fn() } as any,
      pending,
      { instant: (key: string) => key } as any,
      { open: jest.fn() } as any,
      { getCredentials: () => ({ userId: 9, officeId: 1 }) } as any,
      { getApprovedLoansDisbursementSum: () => of({ currencyCode: 'USD', totalDisbursementAmount: 1152.54 }) } as any,
      treasury,
      { markForCheck: jest.fn(), detectChanges: jest.fn() } as any,
      { getActiveSession: () => of({ cashierId: 6, tellerId: 1 }) } as any,
      { getUsers: () => of([]) } as any
    );
  }
  beforeEach(() => setup());
  it('appends the comité session as a reference block', () => {
    expect(referenceBlocksFor(step).map((block) => block.key)).toEqual(['comite_session']);
  });
  it('selects the only matching account and submits it', () => {
    component.ngOnInit();
    expect(component.treasuryBankSelections[11]).toBe(2);
    expect(component.bankSelectionReady(step)).toBe(true);
    component.flow.steps.push({ id: 12, previousStepId: 11 });
    component.completeStep(step);
    expect(pending.completeStep).toHaveBeenCalledWith(11, { treasuryBankAccountId: 2 });
  });
  it('does not guess among multiple banks', () => {
    banks.push({ id: 3, currencyCode: 'USD' });
    component.ngOnInit();
    component.completeStep(step);
    expect(component.treasuryBankSelections[11]).toBeNull();
    expect(pending.completeStep).not.toHaveBeenCalled();
  });
  it('restores a saved eligible bank among multiple accounts', () => {
    setup('{"treasuryBankAccountId":3}');
    banks.push({ id: 3, currencyCode: 'USD' });
    component.ngOnInit();
    expect(component.treasuryBankSelections[11]).toBe(3);
  });
  it('rejects an unavailable saved bank rather than submitting it', () => {
    setup('{"treasuryBankAccountId":99}');
    banks.push({ id: 3, currencyCode: 'USD' });
    component.ngOnInit();
    component.completeStep(step);
    expect(component.bankSelectionReady(step)).toBe(false);
    expect(pending.completeStep).not.toHaveBeenCalled();
  });
  it('excludes inactive and other-currency banks from the default', () => {
    banks.push({ id: 3, currencyCode: 'EUR' }, { id: 4, currencyCode: 'USD', active: false });
    component.ngOnInit();
    expect(component.banksForStep(step).map((bank) => bank.id)).toEqual([2]);
  });
  it('keeps the empty state distinct from a request failure and blocks posting', () => {
    banks.length = 0;
    component.ngOnInit();
    component.completeStep(step);
    expect(component.treasuryBanksLoading).toBe(false);
    expect(component.treasuryBanksError).toBe(false);
    expect(pending.completeStep).not.toHaveBeenCalled();
  });
  it('shows a load failure and retries with a fresh picker request', () => {
    treasury.getBankPicker.mockReturnValueOnce(throwError(() => new Error('offline')));
    component.ngOnInit();
    expect(component.treasuryBanksError).toBe(true);
    component.loadTreasuryBanks();
    expect(treasury.getBankPicker).toHaveBeenLastCalledWith(true);
    expect(component.treasuryBanksError).toBe(false);
    expect(component.treasuryBankSelections[11]).toBe(2);
  });
  it('does not enable completion while bank loading is pending', () => {
    const response = new Subject<any[]>();
    treasury.getBankPicker.mockReturnValue(response);
    component.ngOnInit();
    component.completeStep(step);
    expect(component.bankSelectionReady(step)).toBe(false);
    expect(pending.completeStep).not.toHaveBeenCalled();
    response.next(banks);
    expect(component.bankSelectionReady(step)).toBe(true);
  });
  it('selects the default when currency arrives after the bank list', () => {
    const amount = new Subject<any>();
    (component as any).comiteOtorgamientoService.getApprovedLoansDisbursementSum = () => amount;
    component.ngOnInit();
    expect(component.bankSelectionReady(step)).toBe(false);
    amount.next({ currencyCode: 'USD', totalDisbursementAmount: 1152.54 });
    expect(component.bankSelectionReady(step)).toBe(true);
  });
  it('requires a receiving cashier session before completing committee receipt', () => {
    const receipt = { id: 13, name: 'recepcion_caja_cierre_cuentas_por_cobrar', status: 'open' };
    component.completeStep(receipt);
    expect(pending.completeStep).not.toHaveBeenCalled();
    expect(component.cashierReceptionReady(receipt)).toBe(false);
    component.loadReceivingCashier();
    expect(component.receivingCashier?.cashierId).toBe(6);
    expect(component.cashierReceptionReady(receipt)).toBe(true);
  });
  it('blocks receipt when the session lookup returns no open session', () => {
    (component as any).cashierSessionService.getActiveSession = () => of(null);
    component.loadReceivingCashier();
    expect(component.cashierReceptionReady({ name: 'recepcion_caja_cierre_cuentas_por_cobrar' })).toBe(false);
  });
  it('keeps receipt blocked while the session lookup is pending', () => {
    const response = new Subject<any>();
    (component as any).cashierSessionService.getActiveSession = () => response;
    component.loadReceivingCashier();
    expect(component.cashierReceptionReady({ name: 'recepcion_caja_cierre_cuentas_por_cobrar' })).toBe(false);
    response.next({ cashierId: 6 });
    expect(component.cashierReceptionReady({ name: 'recepcion_caja_cierre_cuentas_por_cobrar' })).toBe(true);
  });
});
