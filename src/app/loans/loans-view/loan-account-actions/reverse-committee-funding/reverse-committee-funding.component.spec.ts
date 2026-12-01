import { FormBuilder } from '@angular/forms';
import { of } from 'rxjs';
import { ReverseCommitteeFundingComponent } from './reverse-committee-funding.component';

describe('Independent committee funding reversal', () => {
  let component: ReverseCommitteeFundingComponent;
  let reversals: any;
  beforeEach(() => {
    Object.defineProperty(globalThis.crypto, 'randomUUID', { configurable: true, value: () => 'test-stable-key' });
    reversals = {
      committeeFunding: jest.fn(() => of({ available: true, canReverse: true, readyDate: '2026-10-28', blockers: [] })),
      reverseCommitteeFunding: jest.fn(() => of({}))
    };
    component = new ReverseCommitteeFundingComponent(
      new FormBuilder(),
      reversals,
      { getBankPicker: jest.fn(() => of([{ id: 8 }])), bankLabel: jest.fn() } as any,
      { businessDate: new Date(2026, 9, 30) } as any,
      { snapshot: { params: { loanId: '42' } } } as any,
      { navigate: jest.fn() } as any
    );
    component.ngOnInit();
    component.form.patchValue({
      destination: 'VAULT',
      note: 'Remove this allocation',
      receiptReference: 'VAULT-RECEIPT-7',
      custodyConfirmed: true
    });
  });
  afterEach(() => component.ngOnDestroy());
  it('returns only the selected loan allocation to vault with a stable retry key', () => {
    component.submit();
    expect(reversals.reverseCommitteeFunding).toHaveBeenCalledWith('42', {
      transactionDate: '2026-10-30',
      dateFormat: 'yyyy-MM-dd',
      locale: 'en',
      note: 'Remove this allocation',
      externalId: 'test-stable-key',
      destination: 'VAULT',
      custodyConfirmed: true,
      receiptReference: 'VAULT-RECEIPT-7'
    });
  });
  it('requires bank destination identity and bank reference', () => {
    component.form.controls.destination.setValue('BANK');
    component.submit();
    expect(reversals.reverseCommitteeFunding).not.toHaveBeenCalled();
    component.form.patchValue({ bankAccountId: 8, bankReference: 'DEPOSIT-19' });
    component.submit();
    expect(reversals.reverseCommitteeFunding).toHaveBeenCalledWith(
      '42',
      expect.objectContaining({ destination: 'BANK', bankAccountId: 8, bankReference: 'DEPOSIT-19' })
    );
  });
  it('blocks unacknowledged custody and dates before funding or in the future', () => {
    component.form.controls.custodyConfirmed.setValue(false);
    expect(component.canSubmit).toBe(false);
    component.form.controls.custodyConfirmed.setValue(true);
    component.form.controls.transactionDate.setValue('2026-10-27');
    expect(component.canSubmit).toBe(false);
    component.form.controls.transactionDate.setValue('2026-10-31');
    expect(component.canSubmit).toBe(false);
  });
  it('does not submit a legacy/manual or changed allocation', () => {
    component.funding.canReverse = false;
    component.submit();
    expect(reversals.reverseCommitteeFunding).not.toHaveBeenCalled();
  });
});
