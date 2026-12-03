import { FormBuilder } from '@angular/forms';
import { LoansAccountTermsStepComponent } from './loans-account-terms-step.component';

describe('LoansAccountTermsStepComponent refinancing', () => {
  let component: LoansAccountTermsStepComponent;

  beforeEach(() => {
    component = new LoansAccountTermsStepComponent(
      new FormBuilder(),
      {} as any,
      { snapshot: { params: {} } } as any,
      {} as any,
      {} as any
    );
  });

  it('maps a single-loan refinance to the compatible API fields', () => {
    component.loansAccountTermsForm.patchValue({
      refinancingMode: 'SINGLE_REFINANCE',
      loanIdToClose: 17
    });

    const payload = component.loansAccountTerms;

    expect(payload.isTopup).toBe(true);
    expect(payload.loanIdToClose).toBe(17);
    expect(payload.loanIdsToClose).toEqual([17]);
    expect(payload.refinancingMode).toBeUndefined();
  });

  it('requires and emits at least two loans for consolidation', () => {
    component.loansAccountTermsForm.patchValue({ refinancingMode: 'CONSOLIDATION' });
    component.loansAccountTermsForm.get('loanIdsToClose').setValue([17]);
    expect(component.loansAccountTermsForm.get('loanIdsToClose').valid).toBe(false);

    component.loansAccountTermsForm.get('loanIdsToClose').setValue([
      17,
      23
    ]);
    const payload = component.loansAccountTerms;

    expect(component.loansAccountTermsForm.get('loanIdsToClose').valid).toBe(true);
    expect(payload.isTopup).toBe(true);
    expect(payload.loanIdToClose).toBeUndefined();
    expect(payload.loanIdsToClose).toEqual([
      17,
      23
    ]);
  });

  it('removes refinancing identifiers for a standard loan', () => {
    component.loansAccountTermsForm.patchValue({ refinancingMode: 'NONE' });

    const payload = component.loansAccountTerms;

    expect(payload.isTopup).toBe(false);
    expect(payload.loanIdToClose).toBeUndefined();
    expect(payload.loanIdsToClose).toBeUndefined();
  });

  it('starts a new loan as standard even when the product can refinance', () => {
    component.loansAccountTermsData = { isTopup: true, loanProductId: 8 };

    (component as any).applyRefinancingModeFromSource();

    expect(component.loansAccountTermsForm.get('refinancingMode').value).toBe('NONE');
    expect(component.loansAccountTermsForm.get('loanIdToClose').valid).toBe(true);
    expect(component.loansAccountTerms.isTopup).toBe(false);
  });

  it('keeps a standard loan selected when the form is refreshed', () => {
    component.loansAccountTermsData = { isTopup: true, loanProductId: 8 };
    (component as any).applyRefinancingModeFromSource();

    (component as any).applyRefinancingModeFromSource();

    expect(component.loansAccountTermsForm.get('refinancingMode').value).toBe('NONE');
    expect(component.loansAccountTerms.isTopup).toBe(false);
  });

  it('keeps a user-selected operation across later form refreshes', () => {
    component.loansAccountTermsData = { isTopup: true, loanProductId: 8 };
    (component as any).applyRefinancingModeFromSource();
    component.loansAccountTermsForm.get('refinancingMode').setValue('CONSOLIDATION');
    component.loansAccountTermsForm.get('refinancingMode').markAsDirty();

    (component as any).applyRefinancingModeFromSource();

    expect(component.loansAccountTermsForm.get('refinancingMode').value).toBe('CONSOLIDATION');
  });

  it('restores an existing refinance from the loans it closes', () => {
    component.loanId = 44;
    component.loansAccountTermsData = {
      isTopup: true,
      loanProductId: 8,
      closureLoanId: 17
    };

    (component as any).applyRefinancingModeFromSource();

    expect(component.loansAccountTermsForm.get('refinancingMode').value).toBe('SINGLE_REFINANCE');
    expect(component.loansAccountTermsForm.get('loanIdToClose').value).toBe(17);
  });

  it('does not fill cash payment while editing an application that has none', () => {
    component.loanId = 527;
    component.paymentTypes = [{ id: 4, isCashPayment: true }];
    component.loansAccountTermsForm.patchValue({ disbursalMethodPaymentTypeId: '' });

    component.setDefaultDisbursalMethodIfEmpty();

    expect(component.loansAccountTermsForm.get('disbursalMethodPaymentTypeId').value).toBe('');
  });

  it.each([
    1,
    2,
    3,
    5,
    6,
    7,
    8
  ])('does not replace selected noncash method %s with cash', (methodId) => {
    component.loanId = null;
    component.paymentTypes = [
      { id: 4, isCashPayment: true },
      { id: methodId, isCashPayment: false }
    ];
    component.loansAccountTermsForm.patchValue({ disbursalMethodPaymentTypeId: methodId });
    component.setDefaultDisbursalMethodIfEmpty();
    expect(component.loansAccountTerms.disbursalMethodPaymentTypeId).toBe(methodId);
  });

  it('defaults cash payment when creating an application', () => {
    component.loanId = null;
    component.paymentTypes = [{ id: 4, isCashPayment: true }];
    component.loansAccountTermsForm.patchValue({ disbursalMethodPaymentTypeId: '' });

    component.setDefaultDisbursalMethodIfEmpty();

    expect(component.loansAccountTermsForm.get('disbursalMethodPaymentTypeId').value).toBe(4);
  });
});
