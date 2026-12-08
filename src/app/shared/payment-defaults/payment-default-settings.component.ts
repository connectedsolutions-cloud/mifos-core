import { Component, Input, OnChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { forkJoin } from 'rxjs';
import { AuthenticationService } from 'app/core/authentication/authentication.service';
import { PaymentDefaultsService, PaymentDefault, PaymentMethod } from './payment-defaults.service';

@Component({
  selector: 'mifosx-payment-default-settings',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    TranslateModule
  ],
  template: `<section class="payment-defaults" aria-labelledby="payment-default-title">
    <h3 id="payment-default-title">{{ 'paymentDefaults.title' | translate }}</h3>
    <p>{{ (productId ? 'paymentDefaults.productHelp' : 'paymentDefaults.tenantHelp') | translate }}</p>
    <p *ngIf="error" role="alert">
      {{ 'paymentDefaults.loadError' | translate }}
      <button type="button" mat-button (click)="load()">{{ 'paymentDefaults.retry' | translate }}</button>
    </p>
    <p *ngIf="saved" role="status">{{ 'paymentDefaults.saved' | translate }}</p>
    <mat-form-field
      ><mat-label>{{ 'paymentDefaults.filter' | translate }}</mat-label> <input matInput [formControl]="filter"
    /></mat-form-field>
    <div *ngFor="let row of visibleRows" class="payment-default-row">
      <div>
        <strong>{{ 'paymentDefaults.operations.' + row.operation | translate }}</strong>
        <div>
          {{ row.name }} · {{ (row.isCashPayment ? 'paymentDefaults.cash' : 'paymentDefaults.nonCash') | translate }}
          <span *ngIf="productId">
            · {{ (row.inherited ? 'paymentDefaults.inherited' : 'paymentDefaults.override') | translate }}</span
          >
        </div>
      </div>
      <mat-form-field *ngIf="canEdit"
        ><mat-label>{{ 'paymentDefaults.method' | translate }}</mat-label>
        <mat-select [formControl]="controls[row.operation]">
          <mat-option *ngIf="productId" [value]="0">{{ 'paymentDefaults.inherit' | translate }}</mat-option>
          <mat-option *ngFor="let method of methods" [value]="method.id">{{ method.name }}</mat-option>
        </mat-select></mat-form-field
      >
      <button *ngIf="canEdit" mat-button type="button" [disabled]="saving || !changed(row)" (click)="save(row)">
        {{ 'paymentDefaults.save' | translate }}
      </button>
    </div>
  </section>`,
  styles: [
    `
      .payment-defaults {
        margin-block: 1.5rem;
        border-top: 1px solid #aaa;
        padding-top: 1rem;
      }
      .payment-default-row {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 1rem;
        margin-block: 1rem;
      }
      .payment-default-row > div {
        flex: 1 1 18rem;
      }
    `

  ]
})
export class PaymentDefaultSettingsComponent implements OnChanges {
  @Input() productId?: number;
  @Input() permission = 'UPDATE_PAYMENTTYPE';
  rows: PaymentDefault[] = [];
  methods: PaymentMethod[] = [];
  controls: Record<string, FormControl<number>> = {};
  filter = new FormControl('', { nonNullable: true });
  error = false;
  saved = false;
  saving = false;
  constructor(
    private service: PaymentDefaultsService,
    private auth: AuthenticationService,
    private translate: TranslateService
  ) {}
  ngOnChanges() {
    this.load();
  }
  get canEdit() {
    const permissions = this.auth.getCredentials()?.permissions ?? [];
    return permissions.includes('ALL_FUNCTIONS') || permissions.includes(this.permission);
  }
  get visibleRows() {
    const search = this.filter.value.trim().toLowerCase();
    return this.rows.filter((row) =>
      [
        row.operation,
        this.translate.instant('paymentDefaults.operations.' + row.operation),
        row.name,
        row.paymentTypeId,
        this.translate.instant(row.inherited ? 'paymentDefaults.inherited' : 'paymentDefaults.override')]
        .join(' ')
        .toLowerCase()
        .includes(search)
    );
  }
  load() {
    this.error = false;
    forkJoin({ rows: this.service.read(this.productId), methods: this.service.methods() }).subscribe({
      next: (result) => {
        this.setRows(result.rows);
        this.methods = result.methods;
      },
      error: () => (this.error = true)
    });
  }
  private setRows(rows: PaymentDefault[]) {
    this.rows = rows;
    this.controls = Object.fromEntries(
      rows.map((row) => [
        row.operation,
        new FormControl(this.productId && row.inherited ? 0 : row.paymentTypeId, { nonNullable: true })
      ])
    );
  }
  changed(row: PaymentDefault) {
    return this.controls[row.operation].value !== (this.productId && row.inherited ? 0 : row.paymentTypeId);
  }
  save(row: PaymentDefault) {
    this.saving = true;
    this.error = false;
    this.saved = false;
    const value = this.controls[row.operation].value;
    this.service.save(row.operation, value === 0 ? null : value, this.productId).subscribe({
      next: (rows) => {
        this.setRows(rows);
        this.saving = false;
        this.saved = true;
      },
      error: () => {
        this.error = true;
        this.saving = false;
      }
    });
  }
}
