import { OperacionesComponent } from './operaciones.component';

describe('Cashier physical cash and cheque totals', () => {
  it('keeps cheque custody separate from cash inflows and outflows', () => {
    const component: any = Object.create(OperacionesComponent.prototype);
    component.refreshTotals([
      { txnAmount: 100, txnType: { value: 'Cash In' }, paymentInstrument: 'CASH' },
      { txnAmount: 25, txnType: { value: 'Cash Out' }, paymentInstrument: 'CASH' },
      { txnAmount: 80, txnType: { value: 'Cash In' }, paymentInstrument: 'CHEQUE' },
      { txnAmount: 10, txnType: { value: 'Cash Out' }, paymentInstrument: 'CHEQUE' }
    ]);
    expect(component.totalEntradas).toBe(100);
    expect(component.totalSalidas).toBe(25);
    expect(component.chequesEnCustodia).toBe(70);
  });
});
