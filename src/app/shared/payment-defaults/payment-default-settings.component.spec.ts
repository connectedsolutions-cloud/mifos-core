import { of, throwError } from 'rxjs';
import { PaymentDefaultSettingsComponent } from './payment-default-settings.component';
describe('PaymentDefaultSettingsComponent', () => {
  let component: PaymentDefaultSettingsComponent;
  let service: any;
  const row = { operation: 'DEPOSIT', paymentTypeId: 2, name: 'Cash', isCashPayment: true, inherited: true };
  beforeEach(() => {
    service = {
      read: jest.fn().mockReturnValue(of([row])),
      methods: jest.fn().mockReturnValue(of([])),
      save: jest.fn().mockReturnValue(of([row]))
    };
    component = new PaymentDefaultSettingsComponent(
      service,
      { getCredentials: () => ({ permissions: ['UPDATE_SAVINGSPRODUCT'] }) } as any,
      { instant: (key: string) => key } as any
    );
    component.productId = 5;
    component.permission = 'UPDATE_SAVINGSPRODUCT';
    component.ngOnChanges();
  });
  it('shows inherited values and lets an authorized product editor override them', () => {
    expect(component.canEdit).toBe(true);
    expect(component.controls.DEPOSIT.value).toBe(0);
    component.controls.DEPOSIT.setValue(8);
    component.save(row);
    expect(service.save).toHaveBeenCalledWith('DEPOSIT', 8, 5);
  });
  it('sends reset-to-inherit rather than a blank tenant method', () => {
    component.controls.DEPOSIT.setValue(0);
    component.save(row);
    expect(service.save).toHaveBeenCalledWith('DEPOSIT', null, 5);
  });
  it('supports operation and method filtering', () => {
    component.filter.setValue('cash');
    expect(component.visibleRows).toHaveLength(1);
    component.filter.setValue('unknown');
    expect(component.visibleRows).toHaveLength(0);
  });
  it('reports a rejected save without claiming success', () => {
    service.save.mockReturnValue(throwError(() => new Error('forbidden')));
    component.save(row);
    expect(component.error).toBe(true);
    expect(component.saved).toBe(false);
    expect(component.saving).toBe(false);
  });
});
