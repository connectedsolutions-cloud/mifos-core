import { FormBuilder } from '@angular/forms';
import { of } from 'rxjs';
import { SavingsAccountTransactionsComponent } from './savings-account-transactions.component';

describe('Savings withdrawal person', () => {
  const actionData: any = {
    paymentTypeOptions: [],
    currency: { code: 'USD' },
    clientId: 8,
    clientName: 'Ana Lopez',
    externalId: 'EXT-1',
    beneficiaries: [{ id: 9, givenName: 'Luis', surname: 'Perez', dui: '01234567-8' }]
  };

  function componentFor(actionName: string, data = actionData) {
    const savings: any = { executeSavingsAccountTransactionsCommand: jest.fn(() => of({})) };
    const route: any = {
      data: of({ savingsAccountActionData: data }),
      snapshot: { params: { name: actionName, savingAccountId: '5' } }
    };
    const component = new SavingsAccountTransactionsComponent(
      new FormBuilder(),
      route,
      { navigate: jest.fn() } as any,
      { formatDate: jest.fn(() => '31 October 2026') } as any,
      savings as any,
      { businessDate: new Date(2026, 9, 31), language: { code: 'en' }, dateFormat: 'dd MMMM yyyy' } as any
    );
    component.ngOnInit();
    return { component, savings };
  }

  it('offers the account owner and active beneficiaries', () => {
    const { component } = componentFor('Withdrawal');

    expect(component.withdrawerOptions).toEqual([
      { value: 'CLIENT:8', partyType: 'CLIENT', name: 'Ana Lopez' },
      { value: 'BENEFICIARY:9', partyType: 'BENEFICIARY', name: 'Luis Perez', identification: '01234567-8' }
    ]);
    expect(component.savingAccountTransactionForm.controls.withdrawnBy).toBeTruthy();
    expect(component.savingAccountTransactionForm.valid).toBe(false);
  });

  it('submits the selected person with the withdrawal', () => {
    const { component, savings } = componentFor('Withdrawal');
    component.savingAccountTransactionForm.controls.transactionAmount.setValue(25);
    component.savingAccountTransactionForm.controls.paymentTypeId.setValue(1);
    component.savingAccountTransactionForm.controls.withdrawnBy.setValue('BENEFICIARY:9');

    component.submit();

    expect(savings.executeSavingsAccountTransactionsCommand).toHaveBeenCalledWith(
      '5',
      'withdrawal',
      expect.objectContaining({
        withdrawnByPartyType: 'BENEFICIARY',
        withdrawnByPartyId: 9,
        transactionAmount: 25
      })
    );
    const payload = savings.executeSavingsAccountTransactionsCommand.mock.calls[0][2];
    expect(payload.withdrawnBy).toBeUndefined();
  });

  it('does not ask for a person on a deposit', () => {
    const { component, savings } = componentFor('Deposit');

    expect(component.withdrawerOptions).toEqual([]);
    expect(component.savingAccountTransactionForm.controls.withdrawnBy).toBeUndefined();
    component.savingAccountTransactionForm.controls.transactionAmount.setValue(10);
    component.submit();
    const payload = savings.executeSavingsAccountTransactionsCommand.mock.calls[0][2];
    expect(payload.withdrawnByPartyType).toBeUndefined();
    expect(payload.withdrawnByPartyId).toBeUndefined();
  });
});
