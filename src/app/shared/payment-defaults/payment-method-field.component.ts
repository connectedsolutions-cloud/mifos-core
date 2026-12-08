import { LoanCashierNoticeComponent } from 'app/teller/loan-cashier-notice.component';
import { Component, Input, OnChanges, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, UntypedFormGroup, UntypedFormControl, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { TranslateModule } from '@ngx-translate/core';
import { forkJoin, Subscription, of } from 'rxjs';
import { PaymentDefaultsService, PaymentDefault, PaymentMethod } from './payment-defaults.service';

@Component({
  selector: 'mifosx-payment-method-field',
  standalone: true,
  imports: [
    LoanCashierNoticeComponent,
    CommonModule,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatSelectModule,
    MatButtonModule,
    TranslateModule
  ],
  template: `<div *ngIf="form" [formGroup]="form">
    <mat-form-field style="width: 100%">
      <mat-label>{{ 'paymentDefaults.method' | translate }}</mat-label>
      <mat-select formControlName="paymentTypeId" required>
        <mat-option *ngFor="let method of methods" [value]="method.id">{{ method.name }}</mat-option>
      </mat-select>
      <mat-hint *ngIf="transferMethodLocked">{{ 'paymentDefaults.transferHelp' | translate }}</mat-hint>
      <mat-error>{{ 'paymentDefaults.required' | translate }}</mat-error>
    </mat-form-field>
    <p *ngIf="correction">{{ 'cashierRouting.correction' | translate }}</p>
    <mifosx-loan-cashier-notice
      *ngIf="routingEnabled && !correction && !transferMethodLocked && cashierOptionsUrl"
      [form]="form"
      [optionsUrl]="cashierOptionsUrl"
      [direction]="direction"
      [activation]="activation"
    ></mifosx-loan-cashier-notice>
    <p *ngIf="loadError" role="alert">
      {{ 'paymentDefaults.loadError' | translate }}
      <button mat-button type="button" (click)="load()">{{ 'paymentDefaults.retry' | translate }}</button>
    </p>
  </div>`
})
export class PaymentMethodFieldComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) form!: UntypedFormGroup;
  @Input() operation = 'EXTERNAL';
  @Input() productId?: number;
  @Input() accountId?: number;
  @Input() clientId?: number;
  @Input() routingEnabled = true;
  @Input() correction = false;
  @Input() fixedMethod = false;
  @Input() activation = false;
  get cashierOptionsUrl(): string {
    const nodes = this.route.pathFromRoot ?? [];
    if (
      !this.accountId &&
      !this.clientId &&
      nodes.some((node) => node.snapshot.params['loanId'] || node.snapshot.params['loanAccountId'])
    )
      return '';
    const id = this.accountId ?? this.service.accountContext(this.route);
    if (id) {
      const closure = Number(this.form?.get('onAccountClosureId')?.value);
      const operation =
        closure === 200 ? 'INTERNAL_TRANSFER' : closure === 300 || closure === 400 ? 'REINVESTMENT' : this.operation;
      return `/cashier-session-options?accountId=${id}&operation=${operation}`;
    }
    if (this.clientId) return `/cashier-session-options?clientId=${this.clientId}`;
    for (const node of this.route.pathFromRoot ?? []) {
      const client = node.snapshot.params['clientId'];
      if (client) return `/cashier-session-options?clientId=${client}`;
    }
    return '';
  }
  get direction(): 'in' | 'out' {
    const closure = Number(this.form?.get('onAccountClosureId')?.value);
    return closure || [
        'WITHDRAWAL',
        'REINVESTMENT',
        'INTEREST_POSTING',
        'OVERDRAFT_INTEREST',
        'WAIVE_CHARGES',
        'CLIENT_WAIVER'
      ].includes(this.operation) ? 'out' : 'in';
  }
  methods: PaymentMethod[] = [];
  loadError = false;
  transferMethodLocked = false;
  private activationOperation: string | null = null;
  private defaults: PaymentDefault[] = [];
  private request?: Subscription;
  private closure?: Subscription;
  private lastDefault?: number;
  constructor(
    private service: PaymentDefaultsService,
    private route: ActivatedRoute
  ) {}
  ngOnChanges() {
    if (!this.form) return;
    if (!this.form.get('paymentTypeId')) this.form.addControl('paymentTypeId', new UntypedFormControl(''));
    const control = this.form.get('paymentTypeId')!;
    control.addValidators(Validators.required);
    control.updateValueAndValidity();
    this.closure?.unsubscribe();
    let previousClosure = this.form.get('onAccountClosureId')?.value;
    this.closure = this.form.valueChanges.subscribe(() => {
      const nextClosure = this.form.get('onAccountClosureId')?.value;
      if (nextClosure !== previousClosure) {
        previousClosure = nextClosure;
        this.applyDefault(true);
      }
    });
    this.load();
  }
  load() {
    this.request?.unsubscribe();
    this.loadError = false;
    this.request = forkJoin({
      defaults: this.service.read(this.productId, this.accountId ?? this.service.accountContext(this.route)),
      methods: this.service.methods(),
      routing:
        this.activation && (this.accountId ?? this.service.accountContext(this.route))
          ? this.service.activationFunding(this.accountId ?? this.service.accountContext(this.route))
          : of(null)
    }).subscribe({
      next: (result) => {
        this.defaults = result.defaults;
        this.methods = result.methods;
        this.activationOperation = result.routing?.activationOperation ?? null;
        this.applyDefault();
      },
      error: () => {
        this.loadError = true;
      }
    });
  }
  private applyDefault(actionChanged = false) {
    const closure = Number(this.form.get('onAccountClosureId')?.value);
    const operation =
      this.activationOperation ??
      (closure === 200 ? 'INTERNAL_TRANSFER' : closure === 300 || closure === 400 ? 'REINVESTMENT' : this.operation);
    const entry = this.defaults.find((row) => row.operation === operation);
    const control = this.form.get('paymentTypeId')!;
    if (entry && this.fixedMethod) {
      control.setValue(entry.paymentTypeId);
      control.disable({ emitEvent: false });
      return;
    }
    if (
      entry &&
      (closure === 200 ||
        (this.activation && this.activationOperation !== null && this.activationOperation !== 'DEPOSIT'))
    ) {
      control.setValue(entry.paymentTypeId);
      control.disable({ emitEvent: false });
      this.transferMethodLocked = true;
      this.lastDefault = entry.paymentTypeId;
      return;
    }
    if (this.transferMethodLocked) {
      control.enable({ emitEvent: false });
      this.transferMethodLocked = false;
    }
    if (entry && (!control.value || (actionChanged && control.value === this.lastDefault))) {
      control.setValue(entry.paymentTypeId);
      this.lastDefault = entry.paymentTypeId;
    }
  }
  ngOnDestroy() {
    this.request?.unsubscribe();
    this.closure?.unsubscribe();
  }
}
