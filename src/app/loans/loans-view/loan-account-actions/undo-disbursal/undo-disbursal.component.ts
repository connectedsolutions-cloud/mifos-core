import { Component, Input, OnChanges, OnDestroy, OnInit } from '@angular/core';
import { UntypedFormControl, UntypedFormBuilder, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { CdkTextareaAutosize } from '@angular/cdk/text-field';
import { HttpClient } from '@angular/common/http';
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
