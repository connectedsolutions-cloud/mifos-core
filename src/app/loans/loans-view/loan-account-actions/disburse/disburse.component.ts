/** Angular Imports */
import { Optional, Component, OnInit, Input } from '@angular/core';
import { UntypedFormGroup, UntypedFormBuilder, Validators, UntypedFormControl } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

/** Custom Services */
import { LoansService } from 'app/loans/loans.service';
import { SettingsService } from 'app/settings/settings.service';
import { Dates } from 'app/core/utils/dates';
import { Currency } from 'app/shared/models/general.model';
import { MatSlideToggle } from '@angular/material/slide-toggle';
import { CdkTextareaAutosize } from '@angular/cdk/text-field';
import { FormatNumberPipe } from '../../../../pipes/format-number.pipe';
import { CashierSessionService } from 'app/teller/cashier-session.service';
import { LoanCashierNoticeComponent } from 'app/teller/loan-cashier-notice.component';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';
import { MatCheckbox } from '@angular/material/checkbox';

/**
 * Disburse Loan Option
 */
@Component({
  selector: 'mifosx-disburse',
  templateUrl: './disburse.component.html',
  styleUrls: ['./disburse.component.scss'],
  imports: [
    ...STANDALONE_SHARED_IMPORTS,
    LoanCashierNoticeComponent,
    MatCheckbox,
    MatSlideToggle,
    CdkTextareaAutosize,
    FormatNumberPipe
  ]
})
export class DisburseComponent implements OnInit {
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
  /** Disbursement Loan Form */
  disbursementLoanForm: UntypedFormGroup;
  currency: Currency;

  /**
   * @param {FormBuilder} formBuilder Form Builder.
   * @param {LoansService} loanService Loan Service.
   * @param {ActivatedRoute} route Activated Route.
   * @param {Router} router Router for navigation.
   * @param {SettingsService} settingsService Settings Service
   */
  constructor(
    private formBuilder: UntypedFormBuilder,
    private loanService: LoansService,
    private route: ActivatedRoute,
    private router: Router,
    private dateUtils: Dates,
    private settingsService: SettingsService,
    @Optional() private cashierSessions: CashierSessionService = null
  ) {
    this.loanId = this.route.snapshot.params['loanId'];
  }

  /**
   * Creates the disbursement loan form
   * and initialize with the required values
   */
  ngOnInit() {
    this.maxDate = this.settingsService.maxFutureDate;
    this.createDisbursementLoanForm();
    this.setDisbursementLoanDetails();
    if (this.dataObject.currency) {
      this.currency = this.dataObject.currency;
    }

    // Get delinquency data for available disbursement amount with over applied
    this.loanService.getLoanDelinquencyDataForTemplate(this.loanId).subscribe((delinquencyData: any) => {
      // Check if the field is at root level
      if (delinquencyData.availableDisbursementAmountWithOverApplied !== undefined) {
        this.dataObject.availableDisbursementAmountWithOverApplied =
          delinquencyData.availableDisbursementAmountWithOverApplied;
      }
      // Also check if it's in delinquent object
      if (delinquencyData.delinquent) {
        this.dataObject.delinquent = delinquencyData.delinquent;
      }
    });
  }

  /**
   * Creates the disbursement loan form.
   */
  createDisbursementLoanForm() {
    this.disbursementLoanForm = this.formBuilder.group({
      actualDisbursementDate: [
        this.settingsService.businessDate,
        Validators.required
      ],
      transactionAmount: [
        '',
        Validators.required
      ],
      externalId: '',
      paymentTypeId: [
        '',
        Validators.required
      ],
      note: '',
      applyRefinancingSurplusAsRepayment: [false]
    });
  }

  setDisbursementLoanDetails() {
    this.paymentTypes = this.dataObject.paymentTypeOptions;
    this.disbursementLoanForm.patchValue({
      paymentTypeId: this.dataObject.disbursalMethodPaymentTypeId ?? '',
      transactionAmount: this.dataObject.amount
      // actualDisbursementDate: new Date(this.dataObject.date)
    });
  }

  /**
   * Add payment detail fields to the UI.
   */
  addPaymentDetails() {
    this.showPaymentDetails = !this.showPaymentDetails;
    if (this.showPaymentDetails) {
      this.disbursementLoanForm.addControl('accountNumber', new UntypedFormControl(''));
      this.disbursementLoanForm.addControl('checkNumber', new UntypedFormControl(''));
      this.disbursementLoanForm.addControl('routingCode', new UntypedFormControl(''));
      this.disbursementLoanForm.addControl('receiptNumber', new UntypedFormControl(''));
      this.disbursementLoanForm.addControl('bankNumber', new UntypedFormControl(''));
    } else {
      this.disbursementLoanForm.removeControl('accountNumber');
      this.disbursementLoanForm.removeControl('checkNumber');
      this.disbursementLoanForm.removeControl('routingCode');
      this.disbursementLoanForm.removeControl('receiptNumber');
      this.disbursementLoanForm.removeControl('bankNumber');
    }
  }

  /** The native command takes principal; only display the server net for its quoted amount. */
  get netCashToDeliver(): number | null {
    const net = this.dataObject.netDisbursalAmount;
    const principal = Number(this.dataObject.amount);
    const requested = Number(this.disbursementLoanForm.controls.transactionAmount.value);
    return typeof net === 'number' &&
      Number.isFinite(net) &&
      net >= 0 &&
      Number.isFinite(principal) &&
      net <= principal &&
      requested === principal
      ? net
      : null;
  }

  get withheldChargesAndTax(): number | null {
    const net = this.netCashToDeliver;
    if (net === null) {
      return null;
    }
    const precision = this.currency?.decimalPlaces ?? 2;
    return Number((Number(this.dataObject.amount) - net).toFixed(precision));
  }

  get configuredPaymentMethod(): any | null {
    return (
      (this.paymentTypes ?? []).find((method: any) => method.id === this.dataObject.disbursalMethodPaymentTypeId) ??
      null
    );
  }

  get netDeliveryLabel(): string {
    return this.configuredPaymentMethod?.isCashPayment === true
      ? 'labels.inputs.Net cash to deliver'
      : 'labels.inputs.Net amount to deliver';
  }

  /** Submits the disbursement form */
  submit() {
    if (this.disbursementLoanForm.invalid) {
      this.disbursementLoanForm.markAllAsTouched();
      return;
    }
    if (!this.configuredPaymentMethod) {
      return;
    }
    const disbursementLoanFormData = this.disbursementLoanForm.value;
    const locale = this.settingsService.language.code;
    const dateFormat = this.settingsService.dateFormat;
    const prevActualDisbursementDate: Date = this.disbursementLoanForm.value.actualDisbursementDate;
    if (disbursementLoanFormData.actualDisbursementDate instanceof Date) {
      disbursementLoanFormData.actualDisbursementDate = this.dateUtils.formatDate(
        prevActualDisbursementDate,
        dateFormat
      );
    }
    const data = {
      ...disbursementLoanFormData,
      dateFormat,
      locale
    };
    if (!this.dataObject.canApplyRefinancingSurplusAsRepayment || !data.applyRefinancingSurplusAsRepayment) {
      delete data.applyRefinancingSurplusAsRepayment;
    }
    // Disbursement records the approved template principal; deductions only affect cash delivered.
    data['transactionAmount'] = Number(this.dataObject.amount);
    data['paymentTypeId'] = this.configuredPaymentMethod.id;
    this.loanService.loanActionButtons(this.loanId, 'disburse', data).subscribe((response: any) => {
      this.cashierSessions?.refreshSession();
      this.router.navigate(['../../general'], { relativeTo: this.route, queryParams: { loanRefresh: Date.now() } });
    });
  }
}
