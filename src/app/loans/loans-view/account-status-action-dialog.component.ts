import { Component, Inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatInput } from '@angular/material/input';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';

@Component({
  selector: 'mifosx-account-status-action-dialog',
  templateUrl: './account-status-action-dialog.component.html',
  imports: [
    ...STANDALONE_SHARED_IMPORTS,
    FormsModule,
    MatDialogModule,
    MatInput
  ]
})
export class AccountStatusActionDialogComponent {
  effectiveDate: string;
  reason = '';

  constructor(
    public dialogRef: MatDialogRef<AccountStatusActionDialogComponent>,
    @Inject(MAT_DIALOG_DATA)
    public data: { title: string; reasonRequired: boolean; helpText?: string; effectiveDate: string }
  ) {
    this.effectiveDate = data.effectiveDate;
  }
}
