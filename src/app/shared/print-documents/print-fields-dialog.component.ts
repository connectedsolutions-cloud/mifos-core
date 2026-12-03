import { CommonModule } from '@angular/common';
import { Component, Inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { TranslateModule } from '@ngx-translate/core';

export interface PrintField {
  key: string;
  label: string;
  value: string;
  optional: boolean;
  readOnly: boolean;
}
@Component({
  selector: 'mifosx-print-fields-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatInputModule,
    TranslateModule
  ],
  template: ` <h2 mat-dialog-title>{{ data.title }}</h2>
    <mat-dialog-content>
      <p>{{ 'printDocuments.reviewHelp' | translate }}</p>
      <form [formGroup]="form" (ngSubmit)="submit()" id="print-fields-form">
        <div class="print-fields">
          <mat-form-field *ngFor="let field of data.fields" appearance="fill">
            <mat-label>{{ field.label }}</mat-label>
            <input
              matInput
              [formControlName]="field.key"
              [readonly]="field.readOnly"
              [required]="!field.optional"
              maxlength="500"
            />
            <mat-hint *ngIf="field.optional">{{ 'printDocuments.optional' | translate }}</mat-hint>
            <mat-error *ngIf="form.controls[field.key].invalid">{{ 'printDocuments.required' | translate }}</mat-error>
          </mat-form-field>
        </div>
      </form>
      <p *ngIf="data.savings">{{ 'printDocuments.signedHelp' | translate }}</p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>{{ 'labels.buttons.Cancel' | translate }}</button>
      <button mat-raised-button color="primary" type="submit" form="print-fields-form" [disabled]="form.invalid">
        {{ 'printDocuments.download' | translate }}
      </button>
    </mat-dialog-actions>`,
  styles: [
    `
      .print-fields {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 16px;
        padding-top: 12px;
      }
      mat-form-field {
        min-width: 0;
      }
      @media (max-width: 600px) {
        .print-fields {
          grid-template-columns: 1fr;
        }
      }
    `

  ]
})
export class PrintFieldsDialogComponent {
  form: FormGroup<Record<string, FormControl<string>>>;
  constructor(
    @Inject(MAT_DIALOG_DATA) public data: { title: string; fields: PrintField[]; savings: boolean },
    private ref: MatDialogRef<PrintFieldsDialogComponent>
  ) {
    this.form = new FormGroup(
      Object.fromEntries(
        data.fields.map((field) => [
          field.key,
          new FormControl(field.value, { nonNullable: true, validators: field.optional ? [Validators.maxLength(500)] : [
                  Validators.required,
                  Validators.pattern(/\S/),
                  Validators.maxLength(500)] })

        ])
      )
    );
  }
  submit(): void {
    if (this.form.valid) {
      this.ref.close(this.form.getRawValue());
    } else {
      this.form.markAllAsTouched();
    }
  }
}
