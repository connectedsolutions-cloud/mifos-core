import { FormBuilder } from '@angular/forms';
import { of } from 'rxjs';
import { RecoveryReceiptDialogComponent } from './recovery-receipt-dialog.component';

describe('Loan-linked recovery receipt entry', () => {
  let component: RecoveryReceiptDialogComponent;
  let receipts: any;
  const settings: any = { businessDate: new Date(2026, 9, 30) };
  function create(mode: 'BANK' | 'CASHIER', session: any = { cashierId: 3 }) {
    Object.defineProperty(globalThis.crypto, 'randomUUID', { configurable: true, value: () => 'stable-receipt-key' });
    receipts = {
      loan: jest.fn(() =>
        of({
          id: 42,
          accountNo: 'LOAN-42',
          clientName: 'Client',
          status: { active: true },
          isTopup: false,
          currency: { code: 'USD' }
        })
      ),
      record: jest.fn(() => of({}))
    };
    component = new RecoveryReceiptDialogComponent(
      new FormBuilder(),
      receipts,
      { getSearchResults: jest.fn(() => of([])) } as any,
      { getActiveSession: jest.fn(() => of(session)), refreshSession: jest.fn() } as any,
      { getBankPicker: jest.fn(() => of([{ id: 8 }])), bankLabel: jest.fn() } as any,
      settings,
      { close: jest.fn() } as any,
      { mode, loanId: 42 }
    );
    component.ngOnInit();
    component.form.patchValue({
      amount: 150,
      reference: 'RECOVER-1',
      note: 'Actual recovered funds',
      custodyConfirmed: true
    });
  }
  afterEach(() => component.ngOnDestroy());
  it('requires an explicitly verified loan and active cashier for cash receipt', () => {
    create('CASHIER', null);
    expect(component.canSave).toBe(false);
    component.session = { cashierId: 3 } as any;
    component.selectedLoanId = null;
    expect(component.canSave).toBe(false);
    component.selectLoan(42);
    component.submit();
    expect(receipts.record).toHaveBeenCalledWith(
      42,
      expect.objectContaining({
        instrument: 'CASH',
        cashierId: 3,
        custodyConfirmed: true,
        externalId: 'stable-receipt-key'
      })
    );
  });
  it('keeps cheque receipt distinct from cash and preserves its instrument', () => {
    create('CASHIER');
    component.form.controls.instrument.setValue('CHEQUE');
    component.submit();
    expect(receipts.record).toHaveBeenCalledWith(42, expect.objectContaining({ instrument: 'CHEQUE', cashierId: 3 }));
  });
  it('requires a receiving bank and posts the loan-linked bank transfer command', () => {
    create('BANK');
    expect(component.canSave).toBe(false);
    component.form.controls.bankAccountId.setValue(8);
    component.submit();
    expect(receipts.record).toHaveBeenCalledWith(
      42,
      expect.objectContaining({ bankAccountId: 8, instrument: 'BANK_TRANSFER', amount: 150 })
    );
    expect(receipts.record.mock.calls[0][1].cashierId).toBeUndefined();
  });
  it('rejects inactive loans and directs refinancings to their existing recovery owner', () => {
    create('BANK');
    receipts.loan.mockReturnValue(of({ status: { active: false }, currency: { code: 'USD' } }));
    component.selectLoan(42);
    expect(component.unsupportedLoan).toBe(true);
    expect(component.canSave).toBe(false);
    receipts.loan.mockReturnValue(of({ status: { active: true }, isTopup: true, currency: { code: 'USD' } }));
    component.selectLoan(42);
    expect(component.unsupportedLoan).toBe(true);
    expect(component.canSave).toBe(false);
    expect(receipts.record).not.toHaveBeenCalled();
  });
  it('requires custody confirmation and a non-future date', () => {
    create('CASHIER');
    component.form.controls.custodyConfirmed.setValue(false);
    expect(component.canSave).toBe(false);
    component.form.controls.custodyConfirmed.setValue(true);
    component.form.controls.transactionDate.setValue('2026-10-29');
    expect(component.canSave).toBe(false);
    component.form.controls.transactionDate.setValue('2026-10-31');
    expect(component.canSave).toBe(false);
  });
});
