/** Angular Imports */
import { Component, Input, OnInit } from '@angular/core';
import { UntypedFormControl, UntypedFormBuilder, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router, ActivatedRoute, RouterLink } from '@angular/router';

/** Custom Services */
import { LoansService } from '../../../loans.service';
import { CdkTextareaAutosize } from '@angular/cdk/text-field';
import { HttpClient } from '@angular/common/http';
import { SettingsService } from 'app/settings/settings.service';
import { RefinancingComponent, RefinancingOperation } from '../../refinancing/refinancing.component';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';

/**
 * Undo Disbursal component.
 */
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
export class UndoDisbursalComponent implements OnInit {
  @Input() actionName: string;

  /** Loan ID. */
  loanId: any;
  /** Undo disbursal form. */
  note: UntypedFormControl;
  refinancing: RefinancingOperation | null = null;
  loading = true;
  loadFailed = false;
  submitting = false;
  transactionDate = new UntypedFormControl(
    this.settingsService.businessDate.toLocaleDateString('en-CA'),
    Validators.required
  );

  /**
   * @param {FormBuilder} formBuilder Form Builder.
   * @param {LoansService} loansService Loans Service.
   * @param {ActivatedRoute} route Activated Route.
   * @param {Router} router Router for navigation.
   */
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

  /**
   * Creates the undo disbursal form.
   */
  ngOnInit() {
    this.note = this.formBuilder.control('', [
      Validators.required,
      Validators.maxLength(1000)]);
    this.loansService.getLoanAccountAssociationDetails(String(this.loanId)).subscribe({
      next: (loan: any) => {
        if (!loan.isTopup) {
          this.loading = false;
          return;
        }
        this.http
          .get<RefinancingOperation>(`/loans/${this.loanId}/refinancing`, { params: { _: String(Date.now()) } })
          .subscribe({
            next: (op) => {
              this.refinancing = op;
              this.loading = false;
            },
            error: () => {
              this.loadFailed = true;
              this.loading = false;
            }
          });
      },
      error: () => {
        this.loadFailed = true;
        this.loading = false;
      }
    });
  }

  /**
   * Submits the undo disbursal form.
   */
  submit() {
    if (
      this.loading ||
      this.loadFailed ||
      this.submitting ||
      this.note.invalid ||
      (this.refinancing && (!this.refinancing.canReverse || this.transactionDate.invalid))
    ) {
      return;
    }
    this.submitting = true;
    let command = 'undodisbursal';
    if (this.actionName === 'Undo Last Disbursal') {
      command = 'undolastdisbursal';
    }
    this.loansService
      .loanActionButtons(this.loanId, command, {
        note: this.note.value,
        ...(this.refinancing
          ? { transactionDate: this.transactionDate.value, dateFormat: 'yyyy-MM-dd', locale: 'en' }
          : {})
      })
      .subscribe({
        next: (response: any) => {
          this.router.navigate(['../../general'], { relativeTo: this.route, queryParams: { loanRefresh: Date.now() } });
        },
        error: () => {
          this.submitting = false;
        }
      });
  }
}
