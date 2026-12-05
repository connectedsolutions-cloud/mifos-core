import { Component, Inject } from '@angular/core';
import { FormGroup, FormControl } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { TranslateModule } from '@ngx-translate/core';
import { PaymentMethodFieldComponent } from './payment-method-field.component';

@Component({
  selector: 'mifosx-cashier-operation-dialog',
  standalone: true,
  imports: [
    MatDialogModule,
    MatButtonModule,
    TranslateModule,
    PaymentMethodFieldComponent
  ],
  template: `<h1 mat-dialog-title>{{ data.title | translate }}</h1>
    <mat-dialog-content
      ><mifosx-payment-method-field
        [form]="form"
        [operation]="data.operation"
        [accountId]="data.accountId"
        [clientId]="data.clientId"
        [fixedMethod]="true"
        [routingEnabled]="!data.clientId"
      ></mifosx-payment-method-field
    ></mat-dialog-content>
    <mat-dialog-actions align="end"
      ><button mat-button [mat-dialog-close]="null">{{ 'labels.buttons.Cancel' | translate }}</button>
      <button mat-raised-button color="primary" [disabled]="!form.valid" (click)="confirm()">
        {{ 'labels.buttons.Confirm' | translate }}
      </button></mat-dialog-actions
    >`
})
export class CashierOperationDialogComponent {
  form = new FormGroup({
    confirmation: new FormControl(true),
    paymentTypeId: new FormControl<number | null>({ value: null, disabled: true })
  });
  constructor(
    @Inject(MAT_DIALOG_DATA) public data: { title: string; operation: string; accountId?: number; clientId?: number },
    private dialog: MatDialogRef<CashierOperationDialogComponent>
  ) {}
  confirm() {
    if (this.form.valid)
      this.dialog.close({
        confirm: true,
        ...(this.form.get('cashierId') ? { cashierId: this.form.get('cashierId').value } : {})
      });
  }
}
