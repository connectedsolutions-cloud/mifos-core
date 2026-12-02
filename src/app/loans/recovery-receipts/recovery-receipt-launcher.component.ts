import { Component, EventEmitter, Input, Output } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';
import { RecoveryReceiptDialogComponent } from './recovery-receipt-dialog.component';

@Component({
  selector: 'mifosx-recovery-receipt-launcher',
  imports: [...STANDALONE_SHARED_IMPORTS],
  template: `<button mat-button type="button" *mifosxHasPermission="'RECORDRECOVERYRECEIPT_LOAN'" (click)="open()">
    {{ (mode === 'BANK' ? 'recoveryReceipt.bankTitle' : 'recoveryReceipt.cashierTitle') | translate }}
  </button>`
})
export class RecoveryReceiptLauncherComponent {
  @Input() mode: 'CASHIER' | 'BANK' = 'CASHIER';
  @Input() bankAccountId?: number;
  @Output() recorded = new EventEmitter<void>();
  constructor(private dialog: MatDialog) {}
  open(): void {
    this.dialog
      .open(RecoveryReceiptDialogComponent, {
        width: '44rem',
        maxWidth: '95vw',
        data: { mode: this.mode, bankAccountId: this.bankAccountId }
      })
      .afterClosed()
      .subscribe((result) => {
        if (result) {
          this.recorded.emit();
        }
      });
  }
}
