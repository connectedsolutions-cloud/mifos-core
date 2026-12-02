import { FormBuilder } from '@angular/forms';
import { of, Subject, throwError } from 'rxjs';
import { UndoDisbursalComponent } from './undo-disbursal.component';

describe('Controlled native disbursal undo review', () => {
  let component: UndoDisbursalComponent;
  let loans: any;
  let http: any;
  let preview: any;
  function create(topup = false, action = 'Undo Disbursal') {
    loans = {
      getLoanAccountAssociationDetails: jest.fn(() => of({ isTopup: topup })),
      loanActionButtons: jest.fn(() => of({}))
    };
    http = {
      get: jest.fn((url: string) =>
        of(
          url.endsWith('/refinancing')
            ? { canReverse: true }
            : url.includes('recovery-proof-transactions')
              ? []
              : preview
        )
      )
    };
    component = new UndoDisbursalComponent(
      new FormBuilder(),
      loans,
      { navigate: jest.fn() } as any,
      http,
      { snapshot: { params: { loanId: '42' } } } as any,
      { businessDate: new Date(2026, 9, 30) } as any
    );
    component.actionName = action;
    component.ngOnInit();
    component.note.setValue('Correct incorrect disbursal');
  }
  beforeEach(() => {
    preview = {
      loanId: 42,
      transactionDate: '2026-10-30',
      canReverse: true,
      recoveryRequired: true,
      manifestHash: 'reviewed-entries',
      blockers: []
    };
    create();
  });
  afterEach(() => component.ngOnDestroy());
  it('requires real recovery evidence before ordinary cash or bank undo', () => {
    component.submit();
    component.fundsRecovered.setValue(true);
    component.recoveryReference.setValue('   ');
    component.submit();
    expect(loans.loanActionButtons).not.toHaveBeenCalled();
    component.recoveryReference.setValue('BANK-RETURN-18');
    component.submit();
    expect(loans.loanActionButtons).toHaveBeenCalledWith('42', 'undodisbursal', {
      note: 'Correct incorrect disbursal',
      transactionDate: '2026-10-30',
      dateFormat: 'yyyy-MM-dd',
      locale: 'en',
      manifestHash: 'reviewed-entries',
      fundsRecovered: true,
      recoveryReference: 'BANK-RETURN-18'
    });
  });
  it('requests and submits the separate last-tranche native action', () => {
    component.ngOnDestroy();
    create(false, 'Undo Last Disbursal');
    expect(http.get).toHaveBeenCalledWith(
      '/loans/42/disbursal-undo-preview',
      expect.objectContaining({ params: expect.objectContaining({ lastTranche: 'true' }) })
    );
    component.fundsRecovered.setValue(true);
    component.recoveryReference.setValue('RECEIPT-4');
    component.submit();
    expect(loans.loanActionButtons.mock.calls[0][1]).toBe('undolastdisbursal');
  });
  it('preserves the existing refinance recovery guard', () => {
    component.ngOnDestroy();
    preview.recoveryRequired = false;
    create(true);
    component.refinancing.canReverse = false;
    component.submit();
    expect(loans.loanActionButtons).not.toHaveBeenCalled();
    component.refinancing.canReverse = true;
    component.submit();
    expect(loans.loanActionButtons).toHaveBeenCalledWith(
      '42',
      'undodisbursal',
      expect.objectContaining({ transactionDate: '2026-10-30', manifestHash: 'reviewed-entries' })
    );
    expect(loans.loanActionButtons.mock.calls[0][2].fundsRecovered).toBeUndefined();
  });
  it('invalidates the manifest when the date changes and ignores stale responses', () => {
    const first = new Subject<any>();
    const second = new Subject<any>();
    http.get.mockReturnValueOnce(first).mockReturnValueOnce(second);
    component.transactionDate.setValue('2026-10-28');
    component.transactionDate.setValue('2026-10-29');
    first.next({ ...preview, transactionDate: '2026-10-28' });
    expect(component.preview).toBeNull();
    second.next({ ...preview, transactionDate: '2026-10-29' });
    expect(component.preview.transactionDate).toBe('2026-10-29');
  });
  it('blocks future dates, missing hashes, preview errors and blank reasons', () => {
    component.transactionDate.setValue('2026-10-31');
    expect(component.canSubmit).toBe(false);
    http.get.mockReturnValueOnce(throwError(() => new Error('offline')));
    component.transactionDate.setValue('2026-10-29');
    expect(component.loadFailed).toBe(true);
    component.preview = { ...preview, manifestHash: undefined };
    component.loading = false;
    component.loadFailed = false;
    expect(component.canSubmit).toBe(false);
    component.preview = preview;
    component.note.setValue('   ');
    expect(component.canSubmit).toBe(false);
  });
  it('allows no optional evidence and sends a selected eligible receipt only when chosen', () => {
    const proof: any = {
      id: 17,
      source: 'LOAN_RECOVERY_RECEIPT',
      loanId: 42,
      date: '2026-10-30',
      amount: 20,
      currencyCode: 'USD',
      reference: 'RECEIPT-17',
      instrument: 'CASH',
      status: 'RECEIVED',
      eligible: true
    };
    component.fundsRecovered.setValue(true);
    component.recoveryReference.setValue('MANUAL-TRACE');
    expect(component.canSubmit).toBe(true);
    component.selectRecoveryProof(proof);
    component.submit();
    expect(loans.loanActionButtons).toHaveBeenCalledWith(
      '42',
      'undodisbursal',
      expect.objectContaining({ recoveryProofId: 17 })
    );
  });
  it('does not select a pending cheque and clears selected evidence when the date changes', () => {
    const proof: any = {
      id: 17,
      source: 'LOAN_RECOVERY_RECEIPT',
      loanId: 42,
      date: '2026-10-30',
      amount: 20,
      reference: 'R17',
      instrument: 'CHEQUE',
      status: 'PENDING_CLEARANCE',
      eligible: true
    };
    component.selectRecoveryProof(proof);
    expect(component.selectedRecoveryProof).toBeNull();
    component.selectRecoveryProof({ ...proof, instrument: 'CASH', status: 'RECEIVED' });
    component.transactionDate.setValue('2026-10-29');
    expect(component.selectedRecoveryProof).toBeNull();
  });
  it('never sends unmatched evidence search text as a proof id', () => {
    component.fundsRecovered.setValue(true);
    component.recoveryReference.setValue('MANUAL-REF');
    component.recoveryProofSearch.setValue('unmatched receipt text');
    component.submit();
    expect(loans.loanActionButtons.mock.calls[0][2].recoveryProofId).toBeUndefined();
  });
});
