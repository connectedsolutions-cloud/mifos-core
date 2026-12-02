import { Component, Inject, OnDestroy, OnInit } from '@angular/core';
import { FormBuilder, FormControl, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { Subscription, of } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, switchMap, take } from 'rxjs/operators';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';
import { SettingsService } from 'app/settings/settings.service';
import { SearchService } from 'app/search/search.service';
import { SearchData } from 'app/search/search.model';
import { CashierSession, CashierSessionService } from 'app/teller/cashier-session.service';
import { TreasuryService } from 'app/treasury/treasury.service';
import { businessDateIso } from '../disbursal-reversal.service';
import { RecoveryInstrument, RecoveryReceiptsService } from './recovery-receipts.service';

export interface RecoveryReceiptDialogData {
  mode: 'CASHIER' | 'BANK';
  loanId?: number;
  bankAccountId?: number;
}
@Component({
  selector: 'mifosx-recovery-receipt-dialog',
  imports: [
    ...STANDALONE_SHARED_IMPORTS,
    MatDialogModule,
    MatAutocompleteModule
  ],
  templateUrl: './recovery-receipt-dialog.component.html',
  styleUrls: ['./recovery-receipt-dialog.component.scss']
})
export class RecoveryReceiptDialogComponent implements OnInit, OnDestroy {
  readonly form;
  readonly loanSearch = new FormControl<string | SearchData>('');
  readonly businessDate: string;
  readonly externalId = crypto.randomUUID();
  readonly instruments: RecoveryInstrument[];
  selectedLoanId: number | null = null;
  unsupportedLoan = false;
  selectedLoanLabel = '';
  loanLoading = false;
  loanSearchFailed = false;
  loanResults: SearchData[] = [];
  session: CashierSession | null = null;
  sessionLoading = false;
  banks: any[] = [];
  bankLoadFailed = false;
  currencyCode = '';
  saving = false;
  saveFailed = false;
  private loanRequest = 0;
  private subscriptions = new Subscription();

  constructor(
    fb: FormBuilder,
    private receipts: RecoveryReceiptsService,
    private search: SearchService,
    private cashierSessions: CashierSessionService,
    private treasury: TreasuryService,
    private settings: SettingsService,
    private dialogRef: MatDialogRef<RecoveryReceiptDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: RecoveryReceiptDialogData
  ) {
    this.businessDate = businessDateIso(this.settings.businessDate);
    this.instruments = this.data.mode === 'BANK' ? ['BANK_TRANSFER'] : [
            'CASH',
            'CHEQUE'
          ];
    this.form = fb.group({
      transactionDate: [
        this.businessDate,
        Validators.required
      ],
      amount: [
        null as
          | number
          | null,
        [
          Validators.required,
          Validators.min(0.01)]

      ],
      instrument: [
        this.instruments[0],
        Validators.required
      ],
      bankAccountId: [
        data.bankAccountId || (null as number | null),
        data.mode === 'BANK' ? Validators.required : []
      ],
      reference: [
        '',
        [
          Validators.required,
          Validators.maxLength(100),
          Validators.pattern(/\S/)]
      ],
      note: [
        '',
        [
          Validators.required,
          Validators.maxLength(1000),
          Validators.pattern(/\S/)]
      ],
      custodyConfirmed: [
        false,
        Validators.requiredTrue
      ]
    });
  }
  ngOnInit(): void {
    if (this.data.loanId) {
      this.selectLoan(this.data.loanId);
    }
    this.subscriptions.add(
      this.loanSearch.valueChanges
        .pipe(
          debounceTime(250),
          distinctUntilChanged(),
          switchMap((value) => {
            if (typeof value !== 'string') {
              return of([] as SearchData[]);
            }
            this.selectedLoanId = null;
            this.selectedLoanLabel = '';
            this.currencyCode = '';
            const query = value.trim();
            this.loanSearchFailed = false;
            if (query.length < 2) {
              return of([] as SearchData[]);
            }
            return this.search.getSearchResults(query, 'loans').pipe(
              catchError(() => {
                this.loanSearchFailed = true;
                return of([] as SearchData[]);
              })
            );
          })
        )
        .subscribe((results: SearchData[]) => (this.loanResults = results.filter((row) => row.entityType === 'LOAN')))
    );
    // Invalidate the selected identity immediately when free text is edited, not after debounce.
    this.subscriptions.add(
      this.loanSearch.valueChanges.subscribe((value) => {
        if (typeof value === 'string') {
          this.selectedLoanId = null;
          this.loanLoading = false;
          this.selectedLoanLabel = '';
          this.currencyCode = '';
          this.loanRequest++;
        }
      })
    );
    if (this.data.mode === 'CASHIER') {
      this.sessionLoading = true;
      this.subscriptions.add(
        this.cashierSessions
          .getActiveSession({ skipCache: true })
          .pipe(take(1))
          .subscribe((session) => {
            this.session = session;
            this.sessionLoading = false;
          })
      );
    } else {
      this.subscriptions.add(
        this.treasury.getBankPicker().subscribe({
          next: (banks) => (this.banks = banks),
          error: () => (this.bankLoadFailed = true)
        })
      );
    }
  }
  displayLoan(value: SearchData | string): string {
    return typeof value === 'string'
      ? value
      : value
        ? `${value.entityAccountNo || value.entityId} · ${value.parentName || value.entityName || ''}`
        : '';
  }
  selectLoan(loanId: number): void {
    const request = ++this.loanRequest;
    this.unsupportedLoan = false;
    this.selectedLoanId = null;
    this.loanLoading = true;
    this.loanSearchFailed = false;
    this.subscriptions.add(
      this.receipts.loan(loanId).subscribe({
        next: (loan) => {
          if (request !== this.loanRequest) {
            return;
          }
          this.unsupportedLoan = loan.isTopup === true || loan.status?.active !== true;
          this.selectedLoanId = this.unsupportedLoan ? null : loanId;
          this.selectedLoanLabel = `${loan.accountNo || loanId} · ${loan.clientName || loan.group?.name || ''}`;
          this.currencyCode = loan.currency?.code || '';
          this.loanLoading = false;
        },
        error: () => {
          if (request === this.loanRequest) {
            this.loanSearchFailed = true;
            this.loanLoading = false;
          }
        }
      })
    );
  }
  get canSave(): boolean {
    const date = this.form.controls.transactionDate.value;
    return (
      !!this.selectedLoanId &&
      !this.unsupportedLoan &&
      !this.loanLoading &&
      !this.saving &&
      this.form.valid &&
      !!date &&
      date <= this.businessDate &&
      (this.data.mode !== 'CASHIER' || date === this.businessDate) &&
      (this.data.mode === 'BANK' ? !this.bankLoadFailed : !this.sessionLoading && !!this.session?.cashierId)
    );
  }
  bankLabel(bank: any): string {
    return this.treasury.bankLabel(bank);
  }
  submit(): void {
    if (!this.canSave) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving = true;
    this.saveFailed = false;
    const value = this.form.getRawValue();
    this.subscriptions.add(
      this.receipts
        .record(this.selectedLoanId, {
          transactionDate: value.transactionDate,
          dateFormat: 'yyyy-MM-dd',
          locale: 'en',
          amount: Number(value.amount),
          instrument: value.instrument,
          reference: value.reference.trim(),
          note: value.note.trim(),
          externalId: this.externalId,
          custodyConfirmed: value.custodyConfirmed,
          ...(this.data.mode === 'BANK'
            ? { bankAccountId: value.bankAccountId }
            : { cashierId: this.session.cashierId })
        })
        .subscribe({
          next: (result) => {
            if (this.data.mode === 'CASHIER') {
              this.cashierSessions.refreshSession();
            }
            this.dialogRef.close(result);
          },
          error: () => {
            this.saving = false;
            this.saveFailed = true;
          }
        })
    );
  }
  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }
}
