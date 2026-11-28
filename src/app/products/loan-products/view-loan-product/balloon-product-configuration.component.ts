import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { FormBuilder, Validators } from '@angular/forms';
import { finalize, forkJoin, of } from 'rxjs';
import { AuthenticationService } from 'app/core/authentication/authentication.service';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';

@Component({
  selector: 'mifosx-balloon-product-configuration',
  standalone: true,
  imports: [...STANDALONE_SHARED_IMPORTS],
  template: ` <details class="m-t-20">
    <summary>{{ 'balloon.productSettings' | translate }}</summary>
    <p role="alert" *ngIf="error">{{ error }}</p>
    <p *ngIf="busy" role="status">{{ 'balloon.loading' | translate }}</p>
    <form [formGroup]="form" (ngSubmit)="save()" *ngIf="loaded">
      <p>{{ 'balloon.productPolicy' | translate }}</p>
      <mat-form-field
        ><mat-label>{{ 'balloon.gl' | translate }}</mat-label
        ><mat-select formControlName="receivableAccountId" required>
          <mat-option *ngFor="let account of accounts" [value]="account.id"
            >{{ account.glCode }} — {{ account.name }}</mat-option
          >
        </mat-select></mat-form-field
      >
      <mat-form-field
        ><mat-label>{{ 'balloon.maximumExtension' | translate }}</mat-label
        ><input matInput type="number" min="1" step="1" formControlName="maximumExtensionDays" required
      /></mat-form-field>
      <mat-checkbox formControlName="enabled">{{ 'balloon.enable' | translate }}</mat-checkbox>
      <p>{{ 'balloon.fixedTerms' | translate }}</p>
      <button
        mat-raised-button
        color="primary"
        type="submit"
        [disabled]="busy || form.invalid || !canEdit || !canReadAccounts"
        *mifosxHasPermission="'UPDATE_LOANPRODUCT'"
      >
        {{ 'balloon.saveSettings' | translate }}
      </button>
    </form>
  </details>`
})
export class BalloonProductConfigurationComponent implements OnInit {
  private http = inject(HttpClient);
  private route = inject(ActivatedRoute);
  private fb = inject(FormBuilder);
  private permissions = inject(AuthenticationService).getCredentials()?.permissions ?? [];
  canEdit = this.permissions.includes('ALL_FUNCTIONS') || this.permissions.includes('UPDATE_LOANPRODUCT');
  canReadAccounts = this.permissions.some((p) => [
      'ALL_FUNCTIONS',
      'ALL_FUNCTIONS_READ',
      'READ_GLACCOUNT'
    ].includes(p));
  productId = Number(this.route.snapshot.params['productId']);
  accounts: any[] = [];
  busy = false;
  loaded = false;
  error = '';
  version: number | null = null;
  form = this.fb.group({
    receivableAccountId: [
      null as
        | number
        | null,
      Validators.required

    ],
    maximumExtensionDays: [
      null as
        | number
        | null,
      [
        Validators.required,
        Validators.min(1),
        Validators.pattern(/^\d+$/)]

    ],
    enabled: [false]
  });
  ngOnInit(): void {
    this.busy = true;
    forkJoin({
      configuration: this.http.get<any>(`/loanproducts/${this.productId}/balloon-configuration`),
      accounts:
        this.canEdit && this.canReadAccounts
          ? this.http.get<any[]>('/glaccounts', { params: { type: 1, usage: 1, disabled: false } })
          : of([])
    })
      .pipe(finalize(() => (this.busy = false)))
      .subscribe({
        next: (result) => {
          this.accounts = result.accounts;
          this.version = result.configuration.version ?? null;
          this.form.patchValue(result.configuration);
          if (!this.accounts.length && result.configuration.receivableAccountId)
            this.accounts = [
              {
                id: result.configuration.receivableAccountId,
                glCode: result.configuration.accountCode,
                name: result.configuration.accountName
              }
            ];
          if (!this.canEdit || !this.canReadAccounts) this.form.disable();
          this.loaded = true;
        },
        error: (error) =>
          (this.error = error?.error?.defaultUserMessage || 'Unable to load balloon product configuration.')
      });
  }
  save(): void {
    if (this.busy || this.form.invalid || !this.canEdit || !this.canReadAccounts) return;
    this.busy = true;
    this.error = '';
    this.http
      .put<any>(`/loanproducts/${this.productId}/balloon-configuration`, {
        ...this.form.getRawValue(),
        version: this.version
      })
      .pipe(finalize(() => (this.busy = false)))
      .subscribe({
        next: (result) => {
          this.version = result.version;
          this.form.patchValue(result);
        },
        error: (error) =>
          (this.error =
            error?.error?.errors?.[0]?.defaultUserMessage ||
            error?.error?.defaultUserMessage ||
            'Unable to save balloon product configuration.')
      });
  }
}
