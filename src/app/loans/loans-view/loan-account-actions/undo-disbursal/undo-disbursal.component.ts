import { Component, Input, OnChanges, OnDestroy, OnInit } from '@angular/core';
import { UntypedFormControl, UntypedFormBuilder, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { CdkTextareaAutosize } from '@angular/cdk/text-field';
import { HttpClient } from '@angular/common/http';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import {
  LoanRecoveryReceipt,
  filterRecoveryProofs,
  selectableRecoveryProof
} from '../../../recovery-receipts/recovery-receipts.service';
import { Subscription } from 'rxjs';
import { LoansService } from '../../../loans.service';
import { DisbursalUndoPreview, businessDateIso, reversalBlockerKey } from '../../../disbursal-reversal.service';
import { SettingsService } from 'app/settings/settings.service';
import { RefinancingComponent, RefinancingOperation } from '../../refinancing/refinancing.component';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';

@Component({
  selector: 'mifosx-undo-disbursal',
  templateUrl: './undo-disbursal.component.html',
  styleUrls: ['./undo-disbursal.component.scss'],
  imports: [
    ...STANDALONE_SHARED_IMPORTS,
    CdkTextareaAutosize,
    MatAutocompleteModule,
    RefinancingComponent
  ]
})
export class UndoDisbursalComponent implements OnInit, OnChanges, OnDestroy {
  @Input() actionName: string;
  loanId: string;
  note: UntypedFormControl;
  refinancing: RefinancingOperation | null = null;
  preview: DisbursalUndoPreview | null = null;
  loading = true;
  loadFailed = false;
  submitting = false;
  readonly businessDate = businessDateIso(this.settingsService.businessDate);
  transactionDate = new UntypedFormControl(this.businessDate, Validators.required);
  fundsRecovered = new UntypedFormControl(false);
  recoveryReference = new UntypedFormControl('', [Validators.maxLength(100)]);
  recoveryProofSearch = new UntypedFormControl('');
  recoveryProofs: LoanRecoveryReceipt[] = [];
  selectedRecoveryProof: LoanRecoveryReceipt | null = null;
  loadingProofs = false;
  proofLoadFailed = false;
  private subscriptions = new Subscription();
  private previewRequest = 0;

  constructor(
    private formBuilder: UntypedFormBuilder,
    private loansService: LoansService,
    private router: Router,
    private http: HttpClient,
    private route: ActivatedRoute,
    private settingsService: SettingsService
  ) {
    this.loanId = this.route.snapshot.params['loanId'];
  }
  ngOnInit(): void {
    this.subscriptions.add(
      this.recoveryProofSearch.valueChanges.subscribe((value) => {
        if (typeof value === 'string' || value === null) {
          this.selectedRecoveryProof = null;
        }
      })
    );
    this.note = this.formBuilder.control('', [
      Validators.required,
      Validators.maxLength(1000),
      Validators.pattern(/\S/)]);
    this.subscriptions.add(
      this.loansService.getLoanAccountAssociationDetails(String(this.loanId)).subscribe({
        next: (loan: any) => {
          if (!loan.isTopup) {
            this.refreshPreview();
            return;
          }
          this.subscriptions.add(
            this.http
              .get<RefinancingOperation>(`/loans/${this.loanId}/refinancing`, {
                params: { _: String(Date.now()) }
              })
              .subscribe({
                next: (op) => {
                  this.refinancing = op;
                  this.refreshPreview();
                },
                error: () => {
                  this.loadFailed = true;
                  this.loading = false;
                }
              })
          );
        },
        error: () => {
          this.loadFailed = true;
          this.loading = false;
        }
      })
    );
    this.subscriptions.add(this.transactionDate.valueChanges.subscribe(() => this.refreshPreview()));
  }
  ngOnChanges(): void {
    if (this.note) {
      this.refreshPreview();
    }
  }
  refreshPreview(): void {
    const request = ++this.previewRequest;
    this.preview = null;
    this.recoveryProofs = [];
    this.selectedRecoveryProof = null;
    this.recoveryProofSearch.setValue('', { emitEvent: false });
    this.proofLoadFailed = false;
    this.loadingProofs = false;
    this.loadFailed = false;
    this.loading = true;
    const date: string = this.transactionDate.value;
    if (!date || date > this.businessDate) {
      this.loading = false;
      return;
    }
    this.subscriptions.add(
      this.http
        .get<DisbursalUndoPreview>(`/loans/${this.loanId}/disbursal-undo-preview`, {
          params: {
            lastTranche: String(this.actionName === 'Undo Last Disbursal'),
            transactionDate: date,
            _: String(Date.now())
          }
        })
        .subscribe({
          next: (preview) => {
            if (request !== this.previewRequest) {
              return;
            }
            this.preview = preview;
            this.loading = false;
            if (preview.recoveryRequired) {
              this.loadRecoveryProofs(date, request);
            }
          },
          error: () => {
            if (request !== this.previewRequest) {
              return;
            }
            this.loadFailed = true;
            this.loading = false;
          }
        })
    );
  }
  private loadRecoveryProofs(date: string, request: number): void {
    this.loadingProofs = true;
    this.subscriptions.add(
      this.http
        .get<LoanRecoveryReceipt[]>(`/loans/${this.loanId}/recovery-proof-transactions`, {
          params: {
            transactionDate: date,
            lastTranche: String(this.actionName === 'Undo Last Disbursal'),
            _: String(Date.now())
          }
        })
        .subscribe({
          next: (proofs) => {
            if (request !== this.previewRequest) {
              return;
            }
            // Only this loan's dedicated receipt endpoint supplies evidence; never infer from matching amount or global vault activity.
            this.recoveryProofs = proofs.filter(
              (proof) =>
                proof.source === 'LOAN_RECOVERY_RECEIPT' &&
                String(proof.loanId) === String(this.loanId) &&
                proof.date <= date
            );
            this.loadingProofs = false;
          },
          error: () => {
            if (request === this.previewRequest) {
              this.loadingProofs = false;
              this.proofLoadFailed = true;
            }
          }
        })
    );
  }
  get filteredRecoveryProofs(): LoanRecoveryReceipt[] {
    const query = this.recoveryProofSearch.value;
    return filterRecoveryProofs(this.recoveryProofs, typeof query === 'string' ? query : '');
  }
  proofDisplay(value: LoanRecoveryReceipt | string | null): string {
    return typeof value === 'string'
      ? value
      : value
        ? `${value.reference} · ${value.date} · ${value.amount} ${value.currencyCode}`
        : '';
  }
  proofSelectable(proof: LoanRecoveryReceipt): boolean {
    return selectableRecoveryProof(proof, this.loanId, this.transactionDate.value);
  }
  selectRecoveryProof(proof: LoanRecoveryReceipt | null): void {
    this.selectedRecoveryProof = proof && this.proofSelectable(proof) ? proof : null;
    if (!this.selectedRecoveryProof) {
      this.recoveryProofSearch.setValue('');
    }
  }
  get canSubmit(): boolean {
    const recoveryValid =
      !this.preview?.recoveryRequired ||
      (this.fundsRecovered.value === true && !!this.recoveryReference.value?.trim() && this.recoveryReference.valid);
    return (
      !this.loading &&
      !this.loadFailed &&
      !this.submitting &&
      this.note?.valid &&
      this.transactionDate.valid &&
      this.preview?.canReverse === true &&
      this.preview.transactionDate === this.transactionDate.value &&
      !!this.preview.manifestHash &&
      (!this.selectedRecoveryProof || this.proofSelectable(this.selectedRecoveryProof)) &&
      recoveryValid &&
      (!this.refinancing || this.refinancing.canReverse)
    );
  }
  blockerParams(code: string): object {
    return { transactionId: code.split('.').pop() };
  }
  blockerKey(code: string): string {
    return reversalBlockerKey('disbursalUndo', code);
  }
  submit(): void {
    if (!this.canSubmit) {
      return;
    }
    this.submitting = true;
    const command = this.actionName === 'Undo Last Disbursal' ? 'undolastdisbursal' : 'undodisbursal';
    this.subscriptions.add(
      this.loansService
        .loanActionButtons(this.loanId, command, {
          note: this.note.value.trim(),
          transactionDate: this.transactionDate.value,
          dateFormat: 'yyyy-MM-dd',
          locale: 'en',
          manifestHash: this.preview.manifestHash,
          ...(this.selectedRecoveryProof ? { recoveryProofId: this.selectedRecoveryProof.id } : {}),
          ...(this.preview.recoveryRequired
            ? {
                fundsRecovered: this.fundsRecovered.value,
                recoveryReference: this.recoveryReference.value.trim()
              }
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
            this.refreshPreview();
          }
        })
    );
  }
  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }
}
