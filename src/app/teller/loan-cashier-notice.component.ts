import { Component, DestroyRef, Input, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpClient, HttpParams } from '@angular/common/http';
import { FormControl, FormGroup, ValidationErrors, ValidatorFn } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { FormatNumberPipe } from 'app/pipes/format-number.pipe';

export interface LoanCashierSession {
  id: number;
  staffId: number;
  staffName: string;
  tellerId: number;
  tellerName: string;
  ownSession: boolean;
}
export interface LoanCashierOptions {
  sessions: LoanCashierSession[];
  paymentMethods: { id: number; instrument: 'CASH' | 'CHEQUE' | null }[];
  requiredCashierId: number | null;
  activationAmount?: number;
  currencyCode?: string;
  internalFunding?: boolean;
  bankRoutes?: { paymentTypeId: number; bankAccountId: number; bankName: string; currencyCode: string }[];
}

@Component({
  selector: 'mifosx-loan-cashier-notice',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    TranslateModule,
    MatFormFieldModule,
    MatSelectModule,
    MatButtonModule,
    FormatNumberPipe
  ],
  template: `
    <section *ngIf="enabled" class="cashier-notice" aria-live="polite" [formGroup]="form">
      <h3>{{ 'loanCashier.title' | translate }}</h3>
      <p *ngIf="loading">{{ 'loanCashier.loading' | translate }}</p>
      <div *ngIf="loadError" role="alert">
        <p>{{ 'loanCashier.loadError' | translate }}</p>
        <button mat-button type="button" (click)="load()">{{ 'loanCashier.retry' | translate }}</button>
      </div>
      <p *ngIf="bankRoute">
        {{ 'labels.text.treasury.postsToBank' | translate }}: <strong>{{ bankRoute.bankName }}</strong>
      </p>
      <ng-container *ngIf="!loading && !loadError">
        <p *ngIf="!form.get('paymentTypeId')?.value">{{ 'loanCashier.selectMethod' | translate }}</p>
        <p *ngIf="form.get('paymentTypeId')?.value && !instrument">{{ 'loanCashier.nonCash' | translate }}</p>
        <ng-container *ngIf="instrument">
          <p *ngIf="sessions.length > 0">
            {{ (direction === 'out' ? 'loanCashier.cashOut' : 'loanCashier.cashIn') | translate }}
            <strong *ngIf="movementAmount !== null"
              >{{ currencyCode || options?.currencyCode }} {{ movementAmount | formatNumber }}</strong
            >
            <span *ngIf="movementAmount === null">{{ 'cashierRouting.finalAmount' | translate }}</span>
          </p>
          <p *ngIf="instrument === 'CHEQUE'">{{ 'loanCashier.cheque' | translate }}</p>
          <p *ngIf="sessions.length === 0 && !requiredCashierId" role="status">
            {{ 'loanCashier.noSessions' | translate }}
          </p>
          <p *ngIf="sessions.length === 0 && requiredCashierId" role="alert">
            {{ 'loanCashier.committeeUnavailable' | translate }}
          </p>
          <ng-container *ngIf="sessions.length > 0">
            <p *ngIf="ownSession">
              {{ 'loanCashier.ownSession' | translate }}:
              <strong>{{ ownSession.staffName }} · {{ ownSession.tellerName }} #{{ ownSession.id }}</strong>
            </p>
            <mat-form-field *ngIf="!ownSession">
              <mat-label>{{ 'loanCashier.session' | translate }}</mat-label>
              <mat-select formControlName="cashierId" required>
                <mat-option *ngFor="let session of sessions" [value]="session.id">
                  {{ session.staffName }} · {{ session.tellerName }} #{{ session.id }}
                </mat-option>
              </mat-select>
              <mat-error>{{ 'loanCashier.selectSession' | translate }}</mat-error>
            </mat-form-field>
            <p *ngIf="requiredCashierId">{{ 'loanCashier.committeeSession' | translate }} #{{ requiredCashierId }}</p>
            <p *ngIf="!ownSession">{{ 'loanCashier.otherOperator' | translate }}</p>
          </ng-container>
        </ng-container>
      </ng-container>
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .cashier-notice {
        margin-block: 1rem;
        padding-block: 1rem;
        border-block: 1px solid var(--mdc-outlined-text-field-outline-color, #74777f);
      }
      h3 {
        margin: 0 0 0.5rem;
        font-size: 1rem;
        font-weight: 600;
      }
      p {
        margin: 0.5rem 0;
        line-height: 1.5;
      }
      strong {
        font-variant-numeric: tabular-nums;
      }
      mat-form-field {
        width: 100%;
        margin-top: 0.5rem;
      }
    `

  ]
})
export class LoanCashierNoticeComponent implements OnInit {
  @Input({ required: true }) form: FormGroup;
  @Input() loanId: string;
  @Input() optionsUrl = '';
  @Input() activation = false;

  @Input() direction: 'in' | 'out' = 'in';
  @Input() currencyCode = '';
  @Input() amount: number | null = null;
  @Input() enabled = true;
  options: LoanCashierOptions | null = null;
  loading = true;
  loadError = false;
  private http = inject(HttpClient);
  private destroyRef = inject(DestroyRef);
  private validator: ValidatorFn = (): ValidationErrors | null => {
    if (!this.enabled) return null;
    if (this.loading || this.loadError) return { cashierOptionsUnavailable: true };
    if (!this.form.get('paymentTypeId')?.value) return { cashierPaymentMethodRequired: true };
    if (this.instrument && this.requiredCashierId && this.sessions.length === 0)
      return { cashierFundedSessionUnavailable: true };
    if (
      this.instrument &&
      this.sessions.length > 0 &&
      !this.sessions.some((s) => s.id === Number(this.form.get('cashierId')?.value))
    ) {
      return { cashierSessionRequired: true };
    }
    return null;
  };

  ngOnInit(): void {
    if (!this.enabled) {
      this.loading = false;
      return;
    }
    this.form.addValidators(this.validator);
    this.form
      .get('paymentTypeId')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.synchronize());
    this.form
      .get('applyRefinancingSurplusAsRepayment')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.synchronize());
    this.destroyRef.onDestroy(() => {
      this.form.removeValidators(this.validator);
      this.form.removeControl('cashierId', { emitEvent: false });
      this.form.updateValueAndValidity({ emitEvent: false });
    });
    this.load();
  }

  load(): void {
    this.loading = true;
    this.loadError = false;
    this.form.updateValueAndValidity({ emitEvent: false });
    this.http
      .get<LoanCashierOptions>(this.optionsUrl || `/loans/${this.loanId}/cashier-session-options`, {
        params: new HttpParams().set('_', String(Date.now()))
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (options) => {
          this.options = options;
          this.loading = false;
          this.synchronize();
        },
        error: () => {
          this.loading = false;
          this.loadError = true;
          this.form.updateValueAndValidity({ emitEvent: false });
        }
      });
  }

  get bankRoute() {
    if (this.activation && (this.options?.internalFunding || Number(this.options?.activationAmount ?? 0) <= 0))
      return null;
    return (
      this.options?.bankRoutes?.find(
        (route) => route.paymentTypeId === Number(this.form.get('paymentTypeId')?.value)
      ) ?? null
    );
  }
  get instrument(): 'CASH' | 'CHEQUE' | null {
    if (
      this.bankRoute ||
      !this.enabled ||
      this.form.get('applyRefinancingSurplusAsRepayment')?.value ||
      (this.activation && (this.options?.internalFunding || Number(this.options?.activationAmount ?? 0) <= 0))
    )
      return null;
    return (
      this.options?.paymentMethods.find((p) => p.id === Number(this.form.get('paymentTypeId')?.value))?.instrument ??
      null
    );
  }
  get requiredCashierId(): number | null {
    return this.direction === 'out' ? (this.options?.requiredCashierId ?? null) : null;
  }
  get sessions(): LoanCashierSession[] {
    const all = this.options?.sessions ?? [];
    const own = all.filter((s) => s.ownSession);
    return (own.length ? own : all).filter((s) => !this.requiredCashierId || s.id === this.requiredCashierId);
  }
  get ownSession(): LoanCashierSession | null {
    return this.sessions.length === 1 && this.sessions[0].ownSession ? this.sessions[0] : null;
  }
  get movementAmount(): number | null {
    return (
      this.amount ??
      (this.activation
        ? this.options?.activationAmount
        : (this.form.get('transactionAmount')?.value ?? this.form.get('amount')?.value)) ??
      null
    );
  }

  private synchronize(): void {
    if (this.instrument && this.sessions.length > 0) {
      if (!this.form.contains('cashierId'))
        this.form.addControl('cashierId', new FormControl<number | null>(null), { emitEvent: false });
      const control = this.form.get('cashierId');
      if (this.ownSession) control.setValue(this.ownSession.id, { emitEvent: false });
      else if (!this.sessions.some((s) => s.id === Number(control.value))) control.setValue(null, { emitEvent: false });
    } else {
      this.form.removeControl('cashierId', { emitEvent: false });
    }
    this.form.updateValueAndValidity({ emitEvent: false });
  }
}
