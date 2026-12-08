/** Angular Imports */
import { Component, OnDestroy, OnInit } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { UntypedFormBuilder, Validators, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs/operators';

/** Custom Services */
import { ReportsService } from 'app/reports/reports.service';
import { SettingsService } from 'app/settings/settings.service';
import { Dates } from 'app/core/utils/dates';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';

/**
 * Export Client Savings Transactions Component
 */
@Component({
  selector: 'mifosx-export-transactions',
  templateUrl: './export-transactions.component.html',
  styleUrls: ['./export-transactions.component.scss'],
  imports: [
    ...STANDALONE_SHARED_IMPORTS,
    FaIconComponent
  ]
})
export class ExportTransactionsComponent implements OnInit, OnDestroy {
  /** Minimum date allowed. */
  minDate = new Date(2000, 0, 1);
  /** Maximum date allowed. */
  maxDate = new Date();
  /** Transactions Report Form */
  transactionsReportForm: any;
  /** substitute for resolver */
  hideOutput = true;
  /** trusted resource URL for PDF output */
  pdfUrl: any;
  /** Savings Account Id */
  accountNo: string;
  generating = false;
  exportError = false;
  private objectUrl: string;

  /**
   * Fetches savings account data from grandparent's `resolve`
   * @param {DomSanitizer} sanitizer DOM Sanitizer
   * @param {ReportsService} reportsService Reports Service
   * @param {FormBuilder} formBuilder Form Builder
   * @param {Dates} dateUtils Date Utils
   * @param {ActivatedRoute} route Activated Route
   * @param {SettingsService} settingsService Settings Service
   */
  constructor(
    private sanitizer: DomSanitizer,
    private reportsService: ReportsService,
    private formBuilder: UntypedFormBuilder,
    private dateUtils: Dates,
    private route: ActivatedRoute,
    private settingsService: SettingsService
  ) {
    this.route.parent.parent.data.subscribe((data: { savingsAccountData: any }) => {
      this.accountNo = data.savingsAccountData.accountNo;
    });
  }

  ngOnInit() {
    this.maxDate = this.settingsService.businessDate;
    this.createTransactionsReportForm();
  }

  /**
   * Creates the transactions report form.
   */
  createTransactionsReportForm() {
    this.transactionsReportForm = this.formBuilder.group(
      {
        fromDate: [
          '',
          Validators.required
        ],
        toDate: [
          '',
          Validators.required
        ]
      },
      {
        validators: (form: any) => {
          const from = form.get('fromDate').value;
          const to = form.get('toDate').value;
          return from && to && from > to ? { dateRange: true } : null;
        }
      }
    );
  }

  /**
   * Generates client savings transactions report.
   */
  generate() {
    if (this.transactionsReportForm.invalid || this.generating) {
      return;
    }
    this.generating = true;
    this.exportError = false;
    this.hideOutput = true;
    this.releasePdf();
    const data = {
      R_startDate: this.dateUtils.formatDate(this.transactionsReportForm.value.fromDate, 'yyyy-MM-dd'),
      R_endDate: this.dateUtils.formatDate(this.transactionsReportForm.value.toDate, 'yyyy-MM-dd'),
      R_accountNo: this.accountNo
    };
    this.reportsService
      .getTableRunReportPdfData('SavingsTransactionExport', data)
      .pipe(finalize(() => (this.generating = false)))
      .subscribe({
        next: (res: any) => {
          if (!res.headers.get('Content-Type')?.toLowerCase().startsWith('application/pdf')) {
            this.exportError = true;
            return;
          }
          this.objectUrl = URL.createObjectURL(new Blob([res.body], { type: 'application/pdf' }));
          this.pdfUrl = this.sanitizer.bypassSecurityTrustResourceUrl(this.objectUrl);
          this.hideOutput = false;
        },
        error: () => (this.exportError = true)
      });
  }

  private releasePdf() {
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = undefined;
    }
  }

  ngOnDestroy() {
    this.releasePdf();
  }
}
