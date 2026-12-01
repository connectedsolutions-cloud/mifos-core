import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';
import { SettingsService } from 'app/settings/settings.service';
import { TreasuryService } from 'app/treasury/treasury.service';
import {
  CommitteeFunding,
  DisbursalReversalService,
  businessDateIso,
  reversalBlockerKey
} from '../../../disbursal-reversal.service';

@Component({
  selector: 'mifosx-reverse-committee-funding',
  templateUrl: './reverse-committee-funding.component.html',
  styleUrls: ['./reverse-committee-funding.component.scss'],
  imports: [...STANDALONE_SHARED_IMPORTS]
})
export class ReverseCommitteeFundingComponent implements OnInit, OnDestroy {
  funding: CommitteeFunding | null = null;
  loading = true;
  loadFailed = false;
  submitting = false;
  bankLoadFailed = false;
  banks: any[] = [];
  readonly loanId: string;
  readonly businessDate: string;
  readonly externalId = crypto.randomUUID();
  readonly form;
  private subscriptions = new Subscription();

  constructor(
    fb: FormBuilder,
    private reversals: DisbursalReversalService,
    private treasury: TreasuryService,
    private settings: SettingsService,
    private route: ActivatedRoute,
    private router: Router
  ) {
    this.loanId = this.route.snapshot.params['loanId'];
    this.businessDate = businessDateIso(this.settings.businessDate);
    this.form = fb.group({
      transactionDate: [
        this.businessDate,
        Validators.required
      ],
      destination: [
        '',
        Validators.required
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
      ],
      receiptReference: [
        '',
        [
          Validators.required,
          Validators.maxLength(100),
          Validators.pattern(/\S/)]
      ],
      bankAccountId: [null as number | null],
      bankReference: ['']
    });
  }
  ngOnInit(): void {
    this.refresh();
    this.subscriptions.add(
      this.form.controls.destination.valueChanges.subscribe((destination) => {
        const bank = destination === 'BANK';
        this.form.controls.bankAccountId.setValidators(bank ? [Validators.required] : []);
        this.form.controls.bankReference.setValidators(
          bank ? [
                Validators.required,
                Validators.maxLength(100),
                Validators.pattern(/\S/)] : []
        );
        this.form.controls.bankAccountId.updateValueAndValidity();
        this.form.controls.bankReference.updateValueAndValidity();
        if (bank && !this.banks.length) {
          this.bankLoadFailed = false;
          this.subscriptions.add(
            this.treasury.getBankPicker().subscribe({
              next: (banks) => (this.banks = banks),
              error: () => (this.bankLoadFailed = true)
            })
          );
        }
      })
    );
  }
  refresh(): void {
    this.loading = true;
    this.loadFailed = false;
    this.subscriptions.add(
      this.reversals.committeeFunding(this.loanId).subscribe({
        next: (funding) => {
          this.funding = funding;
          this.loading = false;
        },
        error: () => {
          this.loadFailed = true;
          this.loading = false;
        }
      })
    );
  }
  get dateInvalid(): boolean {
    const date = this.form.controls.transactionDate.value;
    const earliest = this.funding?.readyDate || this.funding?.operationDate;
    return !date || date > this.businessDate || (!!earliest && date < earliest);
  }
  get canSubmit(): boolean {
    return (
      !this.loading &&
      !this.loadFailed &&
      !this.submitting &&
      this.funding?.canReverse === true &&
      this.form.valid &&
      !this.dateInvalid &&
      !(this.form.controls.destination.value === 'BANK' && this.bankLoadFailed)
    );
  }
  blockerKey(code: string): string {
    return reversalBlockerKey('committeeFunding', code);
  }
  bankLabel(bank: any): string {
    return this.treasury.bankLabel(bank);
  }
  submit(): void {
    if (!this.canSubmit) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting = true;
    const value = this.form.getRawValue();
    this.subscriptions.add(
      this.reversals
        .reverseCommitteeFunding(this.loanId, {
          transactionDate: value.transactionDate,
          dateFormat: 'yyyy-MM-dd',
          locale: 'en',
          note: value.note.trim(),
          externalId: this.externalId,
          destination: value.destination,
          custodyConfirmed: value.custodyConfirmed,
          receiptReference: value.receiptReference.trim(),
          ...(value.destination === 'BANK'
            ? { bankAccountId: value.bankAccountId, bankReference: value.bankReference.trim() }
            : {})
        })
        .subscribe({
          next: () =>
            this.router.navigate(['../../general'], {
              relativeTo: this.route,
              queryParams: { loanRefresh: Date.now() }
            }),
          error: () => {
            this.submitting = false;
            this.refresh();
          }
        })
    );
  }
  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }
}
