import { FormBuilder } from '@angular/forms';
import { of, throwError } from 'rxjs';
import { RefinancingComponent } from './refinancing.component';

describe('Refinancing cash movements', () => {
  let component: RefinancingComponent;
  let http: any;
  beforeEach(() => {
    Object.defineProperty(globalThis.crypto, 'randomUUID', {
      configurable: true,
      value: jest.fn(() => 'unique-movement')
    });
    http = { get: jest.fn(() => of({ available: true, loanId: 42, blockers: [] })), post: jest.fn(() => of({})) };
    component = new RefinancingComponent(http, new FormBuilder(), { businessDate: new Date(2026, 9, 30) } as any);
    component.loanId = 42;
    component.ngOnChanges();
    component.form.setValue({ transactionAmount: 50, transactionDate: '2026-10-30', note: 'Actual cash received' });
  });
  it('records actual payout with an idempotency key', () => {
    component.move(false);
    expect(http.post).toHaveBeenCalledWith(
      '/loans/42?command=payoutRefinance',
      expect.objectContaining({ transactionAmount: 50, externalId: 'unique-movement' })
    );
  });
  it('records actual return as a separate command', () => {
    component.move(true);
    expect(http.post.mock.calls[0][0]).toContain('command=returnRefinance');
  });
  it('reuses the request key after an uncertain failure', () => {
    http.post.mockReturnValue(throwError(() => new Error('timeout')));
    component.move(false);
    component.move(false);
    expect(crypto.randomUUID).toHaveBeenCalledTimes(1);
    expect(http.post.mock.calls[0][1].externalId).toEqual(http.post.mock.calls[1][1].externalId);
  });
  it('does not send invalid, duplicate-click or reversed operations', () => {
    component.form.controls.note.setValue('');
    component.move(false);
    component.form.controls.note.setValue('reason');
    component.busy = true;
    component.move(false);
    component.busy = false;
    component.operation.reversed = true;
    component.move(true);
    expect(http.post).not.toHaveBeenCalled();
  });
});
