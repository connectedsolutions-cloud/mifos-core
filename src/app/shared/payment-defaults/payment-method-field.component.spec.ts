import { FormControl, FormGroup } from '@angular/forms';
import { of, Subject, throwError } from 'rxjs';
import { PaymentMethodFieldComponent } from './payment-method-field.component';

describe('PaymentMethodFieldComponent', () => {
  let service: any;
  let component: PaymentMethodFieldComponent;
  const defaults = [
    { operation: 'EXTERNAL', paymentTypeId: 1 },
    { operation: 'WITHDRAWAL', paymentTypeId: 2 },
    { operation: 'INTERNAL_TRANSFER', paymentTypeId: 3 },
    { operation: 'REINVESTMENT', paymentTypeId: 4 }
  ];
  beforeEach(() => {
    service = {
      read: jest.fn().mockReturnValue(of(defaults)),
      methods: jest.fn().mockReturnValue(of([{ id: 1, name: 'Cash' }])),
      accountContext: jest.fn().mockReturnValue(7),
      activationFunding: jest.fn().mockReturnValue(of({ activationOperation: 'INTERNAL_TRANSFER' }))
    };
    component = new PaymentMethodFieldComponent(service, {} as any);
    component.form = new FormGroup({ paymentTypeId: new FormControl('') });
  });
  afterEach(() => component.ngOnDestroy());
  it('resolves a blank selector from inherited defaults and requires a method', () => {
    component.ngOnChanges();
    expect(component.form.value.paymentTypeId).toBe(1);
    component.form.get('paymentTypeId')!.setValue('');
    expect(component.form.invalid).toBe(true);
    expect(service.read).toHaveBeenCalledWith(undefined, 7);
  });
  it('preserves an explicit or original method', () => {
    component.form.get('paymentTypeId')!.setValue(9);
    component.ngOnChanges();
    expect(component.form.value.paymentTypeId).toBe(9);
  });
  it('does not overwrite an operator choice made while defaults are loading', () => {
    const result = new Subject<any>();
    service.read.mockReturnValue(result);
    component.ngOnChanges();
    component.form.get('paymentTypeId')!.setValue(8);
    result.next(defaults);
    result.complete();
    expect(component.form.value.paymentTypeId).toBe(8);
  });
  it('selects reinvestment and transfer defaults when closure destination changes', () => {
    component.operation = 'WITHDRAWAL';
    component.form.addControl('onAccountClosureId', new FormControl(100));
    component.ngOnChanges();
    expect(component.form.value.paymentTypeId).toBe(2);
    component.form.get('onAccountClosureId')!.setValue(300);
    expect(component.form.value.paymentTypeId).toBe(4);
    component.form.get('onAccountClosureId')!.setValue(200);
    expect(component.form.get('paymentTypeId')!.value).toBe(3);
    expect(component.form.get('paymentTypeId')!.disabled).toBe(true);
  });
  it('leaves a failed lookup visibly unresolved and supports retry', () => {
    service.read.mockReturnValue(throwError(() => new Error('offline')));
    component.ngOnChanges();
    expect(component.loadError).toBe(true);
    expect(component.form.invalid).toBe(true);
    service.read.mockReturnValue(of(defaults));
    component.load();
    expect(component.loadError).toBe(false);
    expect(component.form.valid).toBe(true);
  });
  it('adds a required control for forms that previously had no selector', () => {
    component.form = new FormGroup({});
    component.ngOnChanges();
    expect(component.form.get('paymentTypeId')!.value).toBe(1);
  });
  it('resolves a closure destination added after the initial form load', () => {
    component.operation = 'WITHDRAWAL';
    component.ngOnChanges();
    component.form.addControl('onAccountClosureId', new FormControl(300));
    expect(component.form.get('paymentTypeId')!.value).toBe(4);
  });
  it('preserves an operator choice on reinvestment but uses the configured internal-transfer method', () => {
    component.operation = 'WITHDRAWAL';
    component.form.addControl('onAccountClosureId', new FormControl(100));
    component.ngOnChanges();
    component.form.get('paymentTypeId')!.setValue(9);
    component.form.get('onAccountClosureId')!.setValue(300);
    expect(component.form.get('paymentTypeId')!.value).toBe(9);
    component.form.get('onAccountClosureId')!.setValue(200);
    expect(component.form.get('paymentTypeId')!.value).toBe(3);
  });
  it('keeps loan actions on their existing loan-specific routing contract', () => {
    service.accountContext.mockReturnValue(undefined);
    component = new PaymentMethodFieldComponent(service, { pathFromRoot: [
        { snapshot: { params: { clientId: 5 } } },
        { snapshot: { params: { loanId: 9 } } }] } as any);
    expect(component.cashierOptionsUrl).toBe('');
  });

  it('locks linked activation to its existing internal-transfer method', () => {
    component.activation = true;
    component.ngOnChanges();
    expect(service.activationFunding).toHaveBeenCalledWith(7);
    expect(component.form.get('paymentTypeId')!.value).toBe(3);
    expect(component.form.get('paymentTypeId')!.disabled).toBe(true);
  });
});
