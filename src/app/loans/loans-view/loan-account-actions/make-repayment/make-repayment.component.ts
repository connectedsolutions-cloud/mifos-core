/** Angular Imports */
import { Optional, Component, OnInit, Input, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { UntypedFormGroup, UntypedFormBuilder, Validators, UntypedFormControl } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

/** Custom Services */
import { LoansService } from 'app/loans/loans.service';
import { LoanViewRefreshService } from 'app/loans/loan-view-refresh.service';
import { SettingsService } from 'app/settings/settings.service';
import { Dates } from 'app/core/utils/dates';
import { Currency } from 'app/shared/models/general.model';
import { InputAmountComponent } from '../../../../shared/input-amount/input-amount.component';
import { MatSlideToggle } from '@angular/material/slide-toggle';
import { CdkTextareaAutosize } from '@angular/cdk/text-field';
import { FormatNumberPipe } from '../../../../pipes/format-number.pipe';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { CashierSessionService } from 'app/teller/cashier-session.service';
import { LoanCashierNoticeComponent } from 'app/teller/loan-cashier-notice.component';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';
import { TreasuryBankHintComponent } from 'app/treasury/treasury-bank-hint.component';
import { CopyFeedbackService } from 'app/shared/copy-feedback.service';

/**
 * Loan Make Repayment Component
 */
@Component({
  selector: 'mifosx-make-repayment',
  templateUrl: './make-repayment.component.html',
  styleUrls: ['./make-repayment.component.scss'],
  imports: [
    ...STANDALONE_SHARED_IMPORTS,
    LoanCashierNoticeComponent,
    InputAmountComponent,
    MatSlideToggle,
    CdkTextareaAutosize,
    FormatNumberPipe,
    FaIconComponent,
    TreasuryBankHintComponent
  ]
})
export class MakeRepaymentComponent implements OnInit {
  @Input() dataObject: any;
  /** Loan Id */
  loanId: string;
  /** Payment Type Options */
  paymentTypes: any;
  /** Show payment details */
  showPaymentDetails = false;
  /** Minimum Date allowed. */
  minDate = new Date(2000, 0, 1);
  /** Maximum Date allowed. */
  maxDate = new Date();
  /** Repayment Loan Form */
  repaymentLoanForm: UntypedFormGroup;
  currency: Currency | null = null;

  command: string | null = null;

  classificationOptions: any[] = [];
  balloonOptions: any[] = [];
  balloonPaymentPreview: any;
  balloonPreviewError = '';
  balloonPreviewBusy = false;
  private balloonPreviewSerial = 0;
  private previousBalloonId: number | null = null;
  private regularPaymentAmount: number | string;
  private destroyRef = inject(DestroyRef);
  private copyFeedback = inject(CopyFeedbackService);
  copiedAmountKey: string | null = null;
  private copyResetTimer: ReturnType<typeof setTimeout> | null = null;
  private schedulePeriods: any[] = [];

  /**
   * @param {FormBuilder} formBuilder Form Builder.
   * @param {LoansService} loanService Loan Service.
   * @param {ActivatedRoute} route Activated Route.
   * @param {Router} router Router for navigation.
   * @param {SettingsService} settingsService Settings Service
   * @param {LoanViewRefreshService} loanViewRefreshService Signals loan view to refetch after mutate.
   */
  constructor(
    private formBuilder: UntypedFormBuilder,
    private loanService: LoansService,
    private route: ActivatedRoute,
    private router: Router,
    private dateUtils: Dates,
    private settingsService: SettingsService,
    private loanViewRefreshService: LoanViewRefreshService,
    @Optional() private cashierSessions: CashierSessionService = null
  ) {
    this.loanId = this.route.snapshot.params['loanId'];
    this.destroyRef.onDestroy(() => {
      if (this.copyResetTimer) {
        clearTimeout(this.copyResetTimer);
      }
    });
  }

  /**
   * Creates the repayment loan form
   * and initialize with the required values
   */
  ngOnInit() {
    this.command = this.dataObject.type.code.split('.')[1];
    if (this.command === 'repayment') {
      this.loanService.getLoanBalloons(this.loanId).subscribe({
        next: (data: any) => {
          this.balloonOptions = data.operations.filter(
            (o: any) => o.status === 'EXECUTED' && [
                'principal',
                'interest',
                'fee',
                'penalty'
              ].some((k) => Number(o.outstanding[k]) > 0)
          );
        },
        error: () => {
          this.balloonOptions = [];
        }
      });
    }

    this.maxDate = this.settingsService.businessDate;

    // Check if loan is in simulation mode and adjust maxDate accordingly
    // For simulated loans, allow future dates up to the simulated date or a reasonable future date
    // Try to access loan details from route data first (async)

    // Check parent route data using subscription for async access
    if (this.route.parent) {
      this.route.parent.data.subscribe((data: any) => {
        if (data['loanDetailsData']) {
          this.rememberLoan(data['loanDetailsData']);
        }
      });
    }

    // Also check current route data
    this.route.data.subscribe((data: any) => {
      if (data['loanDetailsData']) {
        this.rememberLoan(data['loanDetailsData']);
      }
    });

    // Always fetch loan details to ensure we have the latest simulation status
    // This is a fallback and ensures we have the data even if route data isn't available
    if (this.loanId) {
      this.loanService.getLoanAccountAssociationDetails(this.loanId).subscribe((loanData: any) => {
        this.rememberLoan(loanData);
      });
    }

    this.createRepaymentLoanForm();
    this.setRepaymentLoanDetails();
    if (this.dataObject.currency) {
      this.currency = this.dataObject.currency;
    }
  }

  /**
   * Updates maxDate to allow future dates if loan is simulated
   */
  private rememberLoan(loanData: any): void {
    this.updateMaxDateForSimulatedLoan(loanData);
    if (loanData?.repaymentSchedule?.periods) {
      this.schedulePeriods = loanData.repaymentSchedule.periods;
    }
  }

  showBalloonPaymentPolicy(): boolean {
    const balloonId = this.repaymentLoanForm?.value?.balloonId;
    if (!balloonId) {
      return false;
    }
    const transactionDate = this.calendarDate(this.repaymentLoanForm.value.transactionDate);
    const balloon = this.balloonOptions.find((option) => option.id === balloonId);
    const balloonDue = this.calendarDate(balloon?.dueDate);
    if (transactionDate == null || balloonDue == null || transactionDate >= balloonDue) {
      return false;
    }
    return this.schedulePeriods.some((period) => this.isPendingRegularRepayment(period, transactionDate));
  }

  private isPendingRegularRepayment(period: any, transactionDate: number): boolean {
    if (period?.balloonOperationId != null || period?.period == null) {
      return false;
    }
    const due = this.calendarDate(period.dueDate);
    return due != null && due <= transactionDate && Number(period.totalOutstandingForPeriod) > 0;
  }

  private calendarDate(value: any): number | null {
    if (value instanceof Date) {
      return isNaN(value.getTime()) ? null : Date.UTC(value.getFullYear(), value.getMonth(), value.getDate());
    }
    if (Array.isArray(value) && value.length >= 3) {
      return Date.UTC(Number(value[0]), Number(value[1]) - 1, Number(value[2]));
    }
    if (typeof value === 'string' && value) {
      const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
      if (match) {
        return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
      }
    }
    return null;
  }

  private updateMaxDateForSimulatedLoan(loanData: any): void {
    // Check if loan is simulated (support both isSimulation and simulated properties)
    const isSimulated = loanData?.isSimulation === true || loanData?.simulated === true;

    if (isSimulated) {
      // If loan is simulated, allow future dates
      // Use simulatedDate if available, otherwise allow dates far into the future
      if (loanData.simulatedDate) {
        const simulatedDate = new Date(loanData.simulatedDate);
        if (!isNaN(simulatedDate.getTime())) {
          this.maxDate = simulatedDate;
        } else {
          // If simulatedDate is invalid, allow dates far into the future
          this.maxDate = new Date(2100, 0, 1);
        }
      } else {
        // If simulated but no simulatedDate, allow dates far into the future
        this.maxDate = new Date(2100, 0, 1);
      }
    }
  }

  /**
   * Creates the create close form.
   */
  createRepaymentLoanForm() {
    this.repaymentLoanForm = this.formBuilder.group({
      transactionDate: [
        this.settingsService.businessDate,
        Validators.required
      ],
      externalId: '',
      paymentTypeId: [
        '',
        Validators.required
      ],
      note: '',
      balloonId: [null],
      skipInterestRefund: [false]
    });

    if (this.isCapitalizedIncome()) {
      this.repaymentLoanForm.addControl(
        'transactionAmount',
        new UntypedFormControl('', [
          Validators.required,
          Validators.min(0.001),
          Validators.max(this.dataObject.amount)])
      );
    } else {
      this.repaymentLoanForm.addControl(
        'transactionAmount',
        new UntypedFormControl('', [
          Validators.required,
          Validators.min(0.001)])
      );
    }
    if (this.isCapitalizedIncome() || this.isBuyDownFee()) {
      this.repaymentLoanForm.addControl('classificationId', new UntypedFormControl(''));
    }
  }

  setRepaymentLoanDetails() {
    this.paymentTypes = this.dataObject.paymentTypeOptions;
    this.classificationOptions = this.dataObject.classificationOptions;
    this.repaymentLoanForm.patchValue({
      transactionAmount: this.dataObject.amount
    });
    this.repaymentLoanForm.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.balloonPaymentPreview = undefined;
      this.balloonPreviewError = '';
      this.balloonPreviewBusy = false;
      this.balloonPreviewSerial++;
    });
    this.repaymentLoanForm.controls.balloonId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((balloonId: number | null) => {
        const amount = this.repaymentLoanForm.controls.transactionAmount;
        if (this.previousBalloonId == null) this.regularPaymentAmount = amount.value;
        const balloon = this.balloonOptions.find((option) => option.id === balloonId);
        if (balloon) {
          const outstanding = [
            'principal',
            'interest',
            'fee',
            'penalty'
          ].reduce((total, key) => total + Number(balloon.outstanding?.[key] || 0), 0);
          const digits = this.dataObject.currency?.decimalPlaces ?? 2;
          amount.setValue(Number(outstanding.toFixed(digits)));
        } else if (balloonId == null && this.previousBalloonId != null) {
          amount.setValue(this.regularPaymentAmount);
        }
        this.previousBalloonId = balloonId;
      });
  }

  /**
   * Add payment detail fields to the UI.
   */
  addPaymentDetails() {
    this.showPaymentDetails = !this.showPaymentDetails;
    if (this.showPaymentDetails) {
      this.repaymentLoanForm.addControl('accountNumber', new UntypedFormControl(''));
      this.repaymentLoanForm.addControl('checkNumber', new UntypedFormControl(''));
      this.repaymentLoanForm.addControl('routingCode', new UntypedFormControl(''));
      this.repaymentLoanForm.addControl('receiptNumber', new UntypedFormControl(''));
      this.repaymentLoanForm.addControl('bankNumber', new UntypedFormControl(''));
    } else {
      this.repaymentLoanForm.removeControl('accountNumber');
      this.repaymentLoanForm.removeControl('checkNumber');
      this.repaymentLoanForm.removeControl('routingCode');
      this.repaymentLoanForm.removeControl('receiptNumber');
      this.repaymentLoanForm.removeControl('bankNumber');
    }
  }

  showDetails(): boolean {
    return !this.isCapitalizedIncome() && !this.isBuyDownFee() && !this.repaymentLoanForm?.value?.balloonId;
  }

  allocationRows(): { key: string; label: string; amount: number }[] {
    const components = this.balloonPaymentPreview?.components ?? {};
    return [
      { key: 'allocation-principal', label: 'balloon.principal', amount: components.principal },
      { key: 'allocation-interest', label: 'balloon.interest', amount: components.interest },
      { key: 'allocation-fee', label: 'balloon.fee', amount: components.fee },
      { key: 'allocation-penalty', label: 'balloon.penalty', amount: components.penalty }
    ];
  }

  portionRows(): { key: string; label: string; amount: number }[] {
    return [
      { key: 'penalty', label: 'labels.inputs.Penalties', amount: this.dataObject?.penaltyChargesPortion },
      { key: 'fee', label: 'labels.inputs.Fees', amount: this.dataObject?.feeChargesPortion },
      { key: 'interest', label: 'labels.inputs.Interest', amount: this.dataObject?.interestPortion },
      { key: 'principal', label: 'labels.inputs.Principal', amount: this.dataObject?.principalPortion },
      { key: 'total', label: 'labels.inputs.Total', amount: this.portionTotal() }
    ];
  }

  portionTotal(): number {
    return [
      this.dataObject?.penaltyChargesPortion,
      this.dataObject?.feeChargesPortion,
      this.dataObject?.interestPortion,
      this.dataObject?.principalPortion
    ].reduce((sum, value) => sum + (Number(value) || 0), 0);
  }

  copyDisplayedAmount(event: Event, key: string): void {
    const figure = (event.currentTarget as HTMLElement).querySelector('.copy-amount-figure')?.textContent?.trim() ?? '';
    if (!figure) {
      return;
    }
    const labelKey = this.portionRows().find((row) => row.key === key)?.label;
    if (!this.copyFeedback.copy(figure, { labelKey })) {
      return;
    }
    this.copiedAmountKey = key;
    if (this.copyResetTimer) {
      clearTimeout(this.copyResetTimer);
    }
    this.copyResetTimer = setTimeout(() => {
      this.copiedAmountKey = null;
    }, 1200);
  }

  isCapitalizedIncome(): boolean {
    return [
      'capitalizedIncome',
      'capitalizedIncomeAdjustment'
    ].includes(this.command);
  }

  isBuyDownFee(): boolean {
    return [
      'buyDownFee'
    ].includes(this.command);
  }

  showInterestRefundCheckbox(): boolean {
    const code = this.dataObject?.type?.code?.toLowerCase() || '';
    return code.includes('merchantissuedrefund') || code.includes('payoutrefund');
  }

  /** Submits the repayment form */
  previewBalloonPayment(): void {
    const value = this.repaymentLoanForm.getRawValue();
    if (!value.balloonId || !value.transactionAmount || this.balloonPreviewBusy) return;
    const serial = ++this.balloonPreviewSerial;
    const date =
      value.transactionDate instanceof Date
        ? this.dateUtils.formatDate(value.transactionDate, 'yyyy-MM-dd')
        : value.transactionDate;
    this.balloonPreviewBusy = true;
    this.balloonPreviewError = '';
    this.loanService
      .previewBalloonPayment(this.loanId, value.balloonId, { transactionDate: date, amount: value.transactionAmount })
      .subscribe({
        next: (result: any) => {
          if (serial !== this.balloonPreviewSerial) return;
          this.balloonPreviewBusy = false;
          this.balloonPaymentPreview = result;
        },
        error: (error: any) => {
          if (serial !== this.balloonPreviewSerial) return;
          this.balloonPreviewBusy = false;
          this.balloonPreviewError =
            error?.error?.errors?.[0]?.defaultUserMessage ||
            error?.error?.defaultUserMessage ||
            'Refresh the balloon payment preview.';
        }
      });
  }

  submit() {
    if (this.repaymentLoanForm.invalid) {
      this.repaymentLoanForm.markAllAsTouched();
      return;
    }
    const repaymentLoanFormData = this.repaymentLoanForm.value;
    const locale = this.settingsService.language.code;
    const dateFormat = this.settingsService.dateFormat;
    const prevTransactionDate: Date = this.repaymentLoanForm.value.transactionDate;
    if (repaymentLoanFormData.transactionDate instanceof Date) {
      repaymentLoanFormData.transactionDate = this.dateUtils.formatDate(prevTransactionDate, dateFormat);
    }
    const data: any = {
      ...repaymentLoanFormData,
      dateFormat,
      locale
    };
    data['transactionAmount'] = data['transactionAmount'] * 1;
    if (repaymentLoanFormData.skipInterestRefund) {
      data.interestRefundCalculation = false;
    }
    delete data.skipInterestRefund;
    if (!data.balloonId) delete data.balloonId;
    else if (this.balloonPaymentPreview?.quoteHash) data.balloonQuoteHash = this.balloonPaymentPreview.quoteHash;
    this.loanService.submitLoanActionButton(this.loanId, data, this.command).subscribe(() => {
      this.cashierSessions?.refreshSession();
      // Flag loan view to cache-bust GET on return (see docs/autorefresh_frontend.md).
      this.loanViewRefreshService.setShouldRefresh();
      this.router.navigate(['../../repayment-schedule'], { relativeTo: this.route });
    });
  }
}
