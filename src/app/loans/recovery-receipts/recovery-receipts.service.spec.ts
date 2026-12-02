import { of, throwError } from 'rxjs';
import { RecoveryReceiptsService, selectableRecoveryProof, filterRecoveryProofs } from './recovery-receipts.service';

describe('Optional loan recovery evidence', () => {
  const proof: any = {
    id: 9,
    source: 'LOAN_RECOVERY_RECEIPT',
    loanId: 42,
    date: '2026-10-30',
    amount: 100,
    currencyCode: 'USD',
    instrument: 'CASH',
    status: 'RECEIVED',
    reference: 'RECEIPT-9',
    eligible: true
  };
  it('accepts only this loan’s received, dated dedicated receipt', () => {
    expect(selectableRecoveryProof(proof, 42, '2026-10-30')).toBe(true);
    expect(selectableRecoveryProof({ ...proof, loanId: 43 }, 42, '2026-10-30')).toBe(false);
    expect(selectableRecoveryProof({ ...proof, date: '2026-10-31' }, 42, '2026-10-30')).toBe(false);
    expect(selectableRecoveryProof({ ...proof, source: 'VAULT_ALLOCATION' }, 42, '2026-10-30')).toBe(false);
  });
  it('keeps pending cheques and unavailable receipts disabled', () => {
    expect(
      selectableRecoveryProof({ ...proof, instrument: 'CHEQUE', status: 'PENDING_CLEARANCE' }, 42, '2026-10-30')
    ).toBe(false);
    expect(selectableRecoveryProof({ ...proof, eligible: false }, 42, '2026-10-30')).toBe(false);
  });
  it('searches receipt reference, date, amount and instrument without inventing matches', () => {
    expect(filterRecoveryProofs([proof], 'receipt-9')).toEqual([proof]);
    expect(filterRecoveryProofs([proof], '2026-10-30')).toEqual([proof]);
    expect(filterRecoveryProofs([proof], '100')).toEqual([proof]);
    expect(filterRecoveryProofs([proof], 'loan-repayment')).toEqual([]);
  });
});

describe('Recovery receipt refresh events', () => {
  const command: any = { instrument: 'BANK_TRANSFER' };
  it('notifies the matching loan only after the receipt was saved', () => {
    const service = new RecoveryReceiptsService({ post: jest.fn(() => of({ resourceId: 9 })) } as any);
    const listener = jest.fn();
    const subscription = service.receiptRecorded.subscribe(listener);
    const request = service.record(42, command);
    expect(listener).not.toHaveBeenCalled();
    request.subscribe();
    expect(listener).toHaveBeenCalledWith(42);
    subscription.unsubscribe();
  });
  it('does not refresh balances or imply success for a failed receipt', () => {
    const service = new RecoveryReceiptsService({
      post: jest.fn(() => throwError(() => new Error('rejected')))
    } as any);
    const listener = jest.fn();
    const subscription = service.receiptRecorded.subscribe(listener);
    service.record(42, command).subscribe({ error: () => undefined });
    expect(listener).not.toHaveBeenCalled();
    subscription.unsubscribe();
  });
});
