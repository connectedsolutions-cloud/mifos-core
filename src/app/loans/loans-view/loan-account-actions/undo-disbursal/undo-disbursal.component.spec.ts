import { FormBuilder } from '@angular/forms';
import { of } from 'rxjs';
import { UndoDisbursalComponent } from './undo-disbursal.component';

describe('Refinance reversal review', () => {
  let component: UndoDisbursalComponent;
  let loans: any;
  let op: any;
  beforeEach(() => {
    op = { available: true, canReverse: true, blockers: [] };
    loans = {
      getLoanAccountAssociationDetails: jest.fn(() => of({ isTopup: true })),
      loanActionButtons: jest.fn(() => of({}))
    };
    const route: any = { snapshot: { params: { loanId: '42' } } };
    const http: any = { get: jest.fn(() => of(op)) };
    component = new UndoDisbursalComponent(new FormBuilder(), loans, { navigate: jest.fn() } as any, http, route, {
      businessDate: new Date(2026, 9, 30)
    } as any);
    component.ngOnInit();
    component.note.setValue('Reverse incorrect refinance');
    component.transactionDate.setValue('2026-10-30');
  });
  it('sends explicit date and reason for the atomic undo command', () => {
    component.submit();
    expect(loans.loanActionButtons).toHaveBeenCalledWith('42', 'undodisbursal', {
      note: 'Reverse incorrect refinance',
      transactionDate: '2026-10-30',
      dateFormat: 'yyyy-MM-dd',
      locale: 'en'
    });
  });
  it('blocks unresolved cash and later loan activity', () => {
    op.canReverse = false;
    component.submit();
    expect(loans.loanActionButtons).not.toHaveBeenCalled();
  });
  it('requires successful preview and reason', () => {
    component.loadFailed = true;
    component.submit();
    component.loadFailed = false;
    component.note.setValue('');
    component.submit();
    expect(loans.loanActionButtons).not.toHaveBeenCalled();
  });
});
