/** Angular Imports */
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { ActivatedRoute, NavigationExtras, Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { FormsModule } from '@angular/forms';
import { Dates } from 'app/core/utils/dates';
import { SettingsService } from 'app/settings/settings.service';

/** Custom Services */
import { LoansService } from '../loans.service';
import { CommitteeFunding, DisbursalReversalService, canShowCommitteeReversal } from '../disbursal-reversal.service';
import { RecoveryReceiptDialogComponent } from '../recovery-receipts/recovery-receipt-dialog.component';
import { LoanViewRefreshService } from '../loan-view-refresh.service';

/** Custom Buttons Configuration */
import { LoansAccountButtonConfiguration } from './loan-accounts-button-config';

/** Dialog Components */
import { ConfirmationDialogComponent } from '../../shared/confirmation-dialog/confirmation-dialog.component';
import { DeleteDialogComponent } from 'app/shared/delete-dialog/delete-dialog.component';
import { LoanStatus } from '../models/loan-status.model';
import { Currency } from 'app/shared/models/general.model';
import { DelinquencyPausePeriod } from '../models/loan-account.model';
import { TranslateService } from '@ngx-translate/core';
import { LoanTransaction } from 'app/products/loan-products/models/loan-account.model';
import { OptionData } from 'app/shared/models/option-data.model';
import { MatCardHeader } from '@angular/material/card';
import { SvgIconComponent } from '../../shared/svg-icon/svg-icon.component';
import { MatTooltip } from '@angular/material/tooltip';
import { NgClass, CurrencyPipe } from '@angular/common';
import { LongTextComponent } from '../../shared/long-text/long-text.component';
import { AccountNumberComponent } from '../../shared/account-number/account-number.component';
import { MatIconButton } from '@angular/material/button';
import { MatMenuTrigger, MatMenu, MatMenuItem } from '@angular/material/menu';
import { MatIcon } from '@angular/material/icon';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { StatusLookupPipe } from '../../pipes/status-lookup.pipe';
import { AccountStatusMarkComponent } from '../../shared/account-status-progress/account-status-mark.component';
import { DateFormatPipe } from '../../pipes/date-format.pipe';
import { FormatNumberPipe } from '../../pipes/format-number.pipe';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';
import { LoanProducts } from 'app/products/loan-products/loan-products';
import { CREDESAL_LOAN_STAFF_ASSIGNMENT_DATATABLE } from './credesal-loan-staff-assignment';
import { LoanNavigationComponent } from './navigation/loan-navigation.component';
import { canAddInterestPause } from './credesal-interest-pause';
import { AccountStatusActionDialogComponent } from './account-status-action-dialog.component';

@Component({
  selector: 'mifosx-loans-view',
  templateUrl: './loans-view.component.html',
  styleUrls: ['./loans-view.component.scss'],
  imports: [
    ...STANDALONE_SHARED_IMPORTS,
    LoanNavigationComponent,
    FormsModule,
    MatCardHeader,
    SvgIconComponent,
    MatTooltip,
    NgClass,
    LongTextComponent,
    AccountNumberComponent,
    MatIconButton,
    MatMenuTrigger,
    MatIcon,
    FaIconComponent,
    MatMenu,
    MatMenuItem,
    CurrencyPipe,
    StatusLookupPipe,
    AccountStatusMarkComponent,
    DateFormatPipe,
    FormatNumberPipe,
    AccountStatusActionDialogComponent
  ]
})
export class LoansViewComponent implements OnInit {
  /** Loan Details Data */
  loanDetailsData: any;
  accountStatusHistory: any[] = [];
  committeeFunding: CommitteeFunding | null = null;
  /** Loan Datatables */
  loanDatatables: any;
  /** Recalculate Interest */
  recalculateInterest: any;
  /** loan Arrears Delinquency config value */
  loanDisplayArrearsDelinquency: number;
  /** Status */
  status: string;
  entityType: string;
  /** Loan Id */
  loanId: number;
  /** Client Id */
  clientId: number;
  /** Button Configuration */
  buttonConfig: LoansAccountButtonConfiguration;
  /** Disburse Transaction number */
  disburseTransactionNo = 0;

  loanDelinquencyClassificationStyle = '';
  loanStatus: LoanStatus;
  loanSubStatus: OptionData | null = null;
  currency: Currency;
  loanReAged = false;
  loanReAmortized = false;

  /** Simulation properties */
  simulatedDate: Date | null = null;
  minSimulatedDate: Date = new Date(2000, 0, 1);
  maxSimulatedDate: Date = new Date();

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    public loansService: LoansService,
    private loanViewRefreshService: LoanViewRefreshService,
    private translateService: TranslateService,
    public dialog: MatDialog,
    private dateUtils: Dates,
    private settingsService: SettingsService,
    private cdr: ChangeDetectorRef,
    private reversals: DisbursalReversalService
  ) {
    this.route.data.subscribe(
      (data: { loanDetailsData: any; loanDatatables: any; loanArrearsDelinquencyConfig: any }) => {
        this.applyLoanDetailsData(data.loanDetailsData, data.loanDatatables, data.loanArrearsDelinquencyConfig);
      }
    );
    this.loanId = this.route.snapshot.params['loanId'];
    this.clientId = this.loanDetailsData.clientId;
  }

  ngOnInit() {
    this.route.params.subscribe((params) => {
      if (this.loanId != params['loanId']) {
        this.loanId = params['loanId'];
        this.reload();
      }
    });
    this.recalculateInterest = this.loanDetailsData.recalculateInterest || true;
    this.status = this.loanDetailsData.status.value;
    this.loanStatus = this.loanDetailsData.status;
    this.loanSubStatus = this.loanDetailsData.subStatus === undefined ? null : this.loanDetailsData.subStatus;
    if (this.loanStatus.active && this.loanDetailsData.multiDisburseLoan) {
      if (this.loanDetailsData && this.loanDetailsData.transactions) {
        this.loanDetailsData.transactions.forEach((transaction: any) => {
          if (transaction.type.disbursement) {
            this.disburseTransactionNo++;
          }
        });
      }
    }
    this.setConditionalButtons();
    this.loadAccountStatusHistory();
    this.loadCommitteeFunding();
    if (this.router.url.includes('clients')) {
      this.entityType = 'Client';
    } else if (this.router.url.includes('groups')) {
      this.entityType = 'Group';
    } else if (this.router.url.includes('centers')) {
      this.entityType = 'Center';
    }
    this.loanDelinquencyClassification();

    // Auto-refresh with cache-bust when returning from mutate (see docs/autorefresh_frontend.md).
    if (this.loanViewRefreshService.consumeShouldRefresh()) {
      this.refreshLoanDetails();
    }
  }

  /**
   * Refetches loan details with cache-bust and updates view state after a loan action.
   */
  onBalloonApplied(): void {
    this.refreshLoanDetails();
  }

  private refreshLoanDetails(): void {
    this.loansService.getLoanAccountAssociationDetails(String(this.loanId), { skipCache: true }).subscribe({
      next: (data) => {
        this.applyLoanDetailsData(data, this.loanDatatables, {
          value: this.loanDisplayArrearsDelinquency
        });
        this.status = this.loanDetailsData.status.value;
        this.setConditionalButtons();
        this.loadAccountStatusHistory();
        this.loadCommitteeFunding();
        this.loanDelinquencyClassification();
        this.cdr.detectChanges();
      }
    });
  }

  private applyLoanDetailsData(loanDetailsData: any, loanDatatables?: any, loanArrearsDelinquencyConfig?: any): void {
    this.committeeFunding = null;
    this.loanDetailsData = loanDetailsData;
    this.status = loanDetailsData.status.value;
    if (loanDatatables !== undefined) {
      this.loanDatatables = (loanDatatables || []).filter(
        (datatable: any) => datatable.registeredTableName !== CREDESAL_LOAN_STAFF_ASSIGNMENT_DATATABLE
      );
    }
    if (loanArrearsDelinquencyConfig !== undefined) {
      this.loanDisplayArrearsDelinquency = loanArrearsDelinquencyConfig.value || 0;
    }
    this.loanStatus = this.loanDetailsData.status;
    this.loanSubStatus = this.loanDetailsData.subStatus === undefined ? null : this.loanDetailsData.subStatus;
    this.currency = this.loanDetailsData.currency;
    this.loansService.saveLoanDisbursementDetailsData(this.loanDetailsData.disbursementDetails);
    this.loanReAged = false;
    this.loanReAmortized = false;
    if (this.loanStatus.active && this.loanDetailsData.transactions) {
      this.loanDetailsData.transactions.forEach((lt: LoanTransaction) => {
        if (!lt.manuallyReversed) {
          if (lt.type.reAge) {
            this.loanReAged = true;
          } else if (lt.type.reAmortize) {
            this.loanReAmortized = true;
          }
        }
      });
    }
    this.setConditionalButtons();
    if (this.loanDetailsData.isSimulation && this.loanDetailsData.simulatedDate) {
      this.simulatedDate = new Date(this.loanDetailsData.simulatedDate);
    }
  }

  private loadCommitteeFunding(): void {
    const loanId = this.loanId;
    this.committeeFunding = null;
    this.reversals.committeeFunding(loanId).subscribe({
      next: (funding) => {
        if (String(loanId) !== String(this.loanId)) {
          return;
        }
        this.committeeFunding = funding;
        this.setConditionalButtons();
      },
      error: () => {
        if (String(loanId) === String(this.loanId)) {
          this.committeeFunding = null;
          this.setConditionalButtons();
        }
      }
    });
  }

  // Defines the buttons based on the status of the loan account
  setConditionalButtons() {
    this.buttonConfig = new LoansAccountButtonConfiguration(this.status, this.loanSubStatus);
    if (canShowCommitteeReversal(this.loanDetailsData.status?.waitingForDisbursal === true, this.committeeFunding)) {
      const action = {
        name: 'Reverse Committee Funds',
        icon: 'undo',
        taskPermissionName: 'REVERSECOMMITTEEFUNDING_LOAN'
      };
      const undoIndex = this.buttonConfig.buttonsArray.findIndex((item) => item.name === 'Undo Disbursal');
      this.buttonConfig.buttonsArray.splice(undoIndex < 0 ? 0 : undoIndex, 0, action);
    }

    if (this.status === 'Submitted and pending approval') {
      this.buttonConfig.addOption({
        name: this.loanDetailsData.loanOfficerName ? 'Change Loan Officer' : 'Assign Loan Officer',
        icon: 'user-tie',
        taskPermissionName: 'DISBURSE_LOAN'
      });

      if (this.loanDetailsData.isVariableInstallmentsAllowed) {
        this.buttonConfig.addOption({
          name: 'Edit Repayment Schedule',
          icon: 'edit',
          taskPermissionName: 'ADJUST_REPAYMENT_SCHEDULE'
        });
      }
    } else if (this.status === 'Approved') {
      this.buttonConfig.addButton({
        name: this.loanDetailsData.loanOfficerName ? 'Change Loan Officer' : 'Assign Loan Officer',
        icon: 'user-tie',
        taskPermissionName: 'DISBURSE_LOAN'
      });
    } else if (this.status === 'Active') {
      if (!this.loanDetailsData.isTopup) {
        this.buttonConfig.addButton({
          name: 'Record Recovery Transfer',
          icon: 'coins',
          taskPermissionName: 'RECORDRECOVERYRECEIPT_LOAN'
        });
      }
      if (this.loanDetailsData.enableBuyDownFee) {
        this.buttonConfig.addButton({
          name: 'Buy Down Fee',
          icon: 'plus',
          taskPermissionName: 'BUYDOWNFEE_LOAN'
        });
      }
      if (this.loanDetailsData.enableIncomeCapitalization) {
        this.buttonConfig.addButton({
          name: 'Capitalized Income',
          icon: 'coins',
          taskPermissionName: 'CAPITALIZEDINCOME_LOAN'
        });
      }

      if (this.loanDetailsData.canDisburse || this.loanDetailsData.multiDisburseLoan) {
        this.buttonConfig.addButton({
          name: 'Disburse',
          icon: 'hand-holding-usd',
          taskPermissionName: 'DISBURSE_LOAN'
        });
      }
      if (this.loanDetailsData.canDisburse) {
        this.buttonConfig.addButton({
          name: 'Disburse to Savings',
          icon: 'piggy-bank',
          taskPermissionName: 'DISBURSETOSAVINGS_LOAN'
        });
      }
      if (this.loanDetailsData.multiDisburseLoan && this.disburseTransactionNo > 1) {
        this.buttonConfig.addButton({
          name: 'Undo Last Disbursal',
          icon: 'undo',
          taskPermissionName: 'DISBURSALLASTUNDO_LOAN'
        });
      }
      if (canAddInterestPause(this.loanDetailsData)) {
        this.buttonConfig.addButton({
          name: 'Add Interest Pause',
          icon: 'calendar',
          taskPermissionName: 'CREATE_INTEREST_PAUSE'
        });
      }
      // loan officer not assigned to loan, below logic
      // helps to display otherwise not
      if (!this.loanDetailsData.loanOfficerName) {
        this.buttonConfig.addButton({
          name: 'Assign Loan Officer',
          icon: 'user-tie',
          taskPermissionName: 'UPDATELOANOFFICER_LOAN'
        });
      }

      if (this.recalculateInterest) {
        this.buttonConfig.addButton({
          name: 'Prepay Loan',
          icon: 'coins',
          taskPermissionName: 'REPAYMENT_LOAN'
        });
      }

      // Allow ChargeOff only If there loan is not already ChargeOff
      if (!this.loanDetailsData.chargedOff) {
        this.buttonConfig.addButton({
          name: 'Charge-Off',
          icon: 'coins',
          taskPermissionName: 'CHARGEOFF_LOAN'
        });
      } else {
        this.buttonConfig.addButton({
          name: 'Undo Charge-Off',
          icon: 'undo',
          taskPermissionName: 'UNDOCHARGEOFF_LOAN'
        });
      }

      // Allow Re-Ageing only when there is not any Re-Age transaction
      if (!this.loanReAged) {
        this.buttonConfig.addButton({
          name: 'Re-Age',
          icon: 'calendar',
          taskPermissionName: 'REAGE_LOAN'
        });
      } else {
        this.buttonConfig.addButton({
          name: 'Undo Re-Age',
          icon: 'undo',
          taskPermissionName: 'UNDO_REAGE_LOAN'
        });
      }

      if (!this.loanReAmortized) {
        this.buttonConfig.addButton({
          name: 'Re-Amortize',
          icon: 'calendar-alt',
          taskPermissionName: 'REAMORTIZE_LOAN'
        });
      } else {
        this.buttonConfig.addButton({
          name: 'Undo Re-Amortize',
          icon: 'undo',
          taskPermissionName: 'UNDO_REAMORTIZE_LOAN'
        });
      }
    } else if (this.status === 'Closed (obligations met)' || this.status === 'Overpaid') {
      if (this.loanDetailsData.multiDisburseLoan) {
        this.buttonConfig.addButton({
          name: 'Disburse',
          icon: 'hand-holding-usd',
          taskPermissionName: 'DISBURSE_LOAN'
        });
      }
      if (LoanProducts.isAdvancedPaymentAllocationStrategy(this.loanDetailsData.transactionProcessingStrategyCode)) {
        this.buttonConfig.addButton({
          name: 'Reschedule',
          icon: 'calendar',
          taskPermissionName: 'CREATE_RESCHEDULELOAN'
        });
      }
    }
    this.applyAccountControlButtons();
  }

  private applyAccountControlButtons(): void {
    if (this.status !== 'Active') {
      return;
    }
    const control = this.loanDetailsData?.accountControlStatus || 'NONE';
    if (control === 'BLOCKED') {
      this.buttonConfig.buttonsArray = [
        {
          name: 'Unblock',
          icon: 'lock-open',
          taskPermissionName: 'UNBLOCK_LOAN'
        }
      ];
      this.buttonConfig.optionArray = [];
      this.buttonConfig.optionPaymentArray = [];
      return;
    }
    if (control === 'FROZEN') {
      this.buttonConfig.addButton({ name: 'Unfreeze', icon: 'lock-open', taskPermissionName: 'UNFREEZE_LOAN' });
      return;
    }
    if (control === 'RESTRICTED') {
      this.buttonConfig.addButton({ name: 'Unrestrict', icon: 'eye', taskPermissionName: 'UNRESTRICT_LOAN' });
      return;
    }
    this.buttonConfig.addButton({ name: 'Block', icon: 'ban', taskPermissionName: 'BLOCK_LOAN' });
    this.buttonConfig.addButton({ name: 'Restrict', icon: 'eye-slash', taskPermissionName: 'RESTRICT_LOAN' });
    this.buttonConfig.addButton({ name: 'Freeze', icon: 'pause', taskPermissionName: 'FREEZE_LOAN' });
  }

  loanAction(actionName: string) {
    switch (actionName) {
      case 'Record Recovery Transfer':
        this.dialog
          .open(RecoveryReceiptDialogComponent, {
            width: '44rem',
            maxWidth: '95vw',
            data: { mode: 'BANK', loanId: Number(this.loanId) }
          })
          .afterClosed()
          .subscribe((result) => {
            if (result) {
              this.refreshLoanDetails();
            }
          });
        break;
      case 'Mark Ready for Comité':
      case 'Awaiting Approval':
      case 'Ready for Comite':
        this.loansService
          .loanActionButtons(this.loanId, 'markReadyForComite', {
            readyForComite: !this.loanDetailsData?.readyForComite
          })
          .subscribe(() => {
            this.refreshLoanDetails();
          });
        break;
      case 'Recover From Guarantor':
        this.recoverFromGuarantor();
        break;
      case 'Delete':
        this.deleteLoanAccount();
        break;
      case 'Modify Application':
        this.router.navigate(['edit-loans-account'], { relativeTo: this.route });
        break;
      case 'Transfer Funds':
        const queryParams: any = { loanId: this.loanId, accountType: 'fromloans' };
        this.router.navigate(['transfer-funds/make-account-transfer'], {
          relativeTo: this.route,
          queryParams: queryParams
        });
        break;
      case 'Undo Re-Age':
      case 'Undo Re-Amortize':
      case 'Undo Charge-Off':
        this.undoLoanAction(actionName);
        break;
      case 'Block':
      case 'Unblock':
      case 'Restrict':
      case 'Unrestrict':
      case 'Freeze':
      case 'Unfreeze':
        this.openAccountStatusDialog(actionName);
        break;
      default:
        const navigationExtras: NavigationExtras = {
          relativeTo: this.route,
          state: {
            data: this.loanDetailsData
          }
        };
        this.router.navigate(
          [
            'actions',
            actionName
          ],
          navigationExtras
        );
        break;
    }
  }

  /**
   * Recover from guarantor action
   */
  private recoverFromGuarantor() {
    const recoverFromGuarantorDialogRef = this.dialog.open(ConfirmationDialogComponent, {
      data: {
        heading: this.translateService.instant('labels.heading.Recover from Guarantor'),
        dialogContext: this.translateService.instant(
          'labels.dialogContext.Are you sure you want recover from Guarantor'
        ),
        type: 'Mild'
      }
    });
    recoverFromGuarantorDialogRef.afterClosed().subscribe((response: any) => {
      if (response.confirm) {
        this.loansService.loanActionButtons(this.loanId, 'recoverGuarantees').subscribe(() => {
          this.reload();
        });
      }
    });
  }

  loanDelinquencyClassification(): void {
    this.loanDelinquencyClassificationStyle = '';
    if (this.loanDetailsData.delinquent && this.loanDetailsData.delinquent.delinquencyPausePeriods) {
      this.loanDetailsData.delinquent.delinquencyPausePeriods.some((period: DelinquencyPausePeriod) => {
        if (period.active) {
          this.loanDelinquencyClassificationStyle = 'fa fa-stop status-pending';
        }
      });
    }
  }

  undoLoanAction(actionName: string): void {
    actionName = actionName.replace('Undo ', '');
    const undoTransactionAccountDialogRef = this.dialog.open(ConfirmationDialogComponent, {
      data: {
        heading: this.translateService.instant('labels.heading.Undo Transaction'),
        dialogContext:
          this.translateService.instant('labels.dialogContext.Are you sure you want undo the transaction type') +
          ' ' +
          this.translateService.instant('labels.menus.' + actionName)
      }
    });
    undoTransactionAccountDialogRef.afterClosed().subscribe((response: any) => {
      if (response.confirm) {
        let undoCommand: string = '';
        switch (actionName) {
          case 'Re-Age':
            undoCommand = 'undoReAge';
            break;
          case 'Re-Amortize':
            undoCommand = 'undoReAmortize';
            break;
          case 'Charge-Off':
            undoCommand = 'undo-charge-off';
            break;
        }
        this.loansService.executeLoansAccountTransactionsCommand(String(this.loanId), undoCommand, {}).subscribe(() => {
          this.reload();
        });
      }
    });
  }

  iconLoanStatusColor() {
    const control = this.loanDetailsData?.accountControlStatus;
    if (control === 'BLOCKED' || control === 'RESTRICTED' || control === 'FROZEN') {
      return control;
    }
    if (this.loanDetailsData.chargedOff) {
      return 'loanStatusType.chargeoff';
    }
    if (this.isContractTermination(this.loanSubStatus)) {
      return 'loanSubStatusType.contractTermination';
    }
    if (this.loanDetailsData.inArrears) {
      return 'loanStatusType.activeOverdue';
    }
    return this.loanDetailsData.status.code;
  }

  accountStatusName(status: string): string {
    switch (status) {
      case 'BLOCKED':
        return 'Blocked';
      case 'RESTRICTED':
        return 'Restricted';
      case 'FROZEN':
        return 'Frozen';
      default:
        return status;
    }
  }

  accountStatusLabelKey(): string {
    switch (this.loanDetailsData?.accountControlStatus) {
      case 'BLOCKED':
        return 'Blocked';
      case 'RESTRICTED':
        return 'Restricted';
      case 'FROZEN':
        return 'Frozen';
      default:
        return this.loanDetailsData.status.value;
    }
  }

  private loadAccountStatusHistory(): void {
    this.loansService.getAccountStatusHistory(String(this.loanId)).subscribe((rows) => {
      this.accountStatusHistory = rows || [];
    });
  }

  private openAccountStatusDialog(actionName: string): void {
    const commands: Record<string, string> = {
      Block: 'block',
      Unblock: 'unblock',
      Restrict: 'restrict',
      Unrestrict: 'unrestrict',
      Freeze: 'freeze',
      Unfreeze: 'unfreeze'
    };
    const dialogRef = this.dialog.open(AccountStatusActionDialogComponent, {
      data: {
        title: this.translateService.instant('labels.menus.' + actionName),
        reasonRequired: actionName === 'Block',
        helpText: actionName === 'Block' ? this.translateService.instant('labels.inputs.Block reason examples') : '',
        effectiveDate: this.dateUtils.formatDate(this.settingsService.businessDate, this.settingsService.dateFormat)
      }
    });
    dialogRef.afterClosed().subscribe((result: { effectiveDate: string; reason: string } | undefined) => {
      if (!result?.effectiveDate) {
        return;
      }
      this.loansService
        .loanActionButtons(this.loanId, commands[actionName], {
          effectiveDate: result.effectiveDate,
          dateFormat: this.settingsService.dateFormat,
          locale: this.settingsService.language.code,
          reason: result.reason
        })
        .subscribe(() => {
          this.reload();
        });
    });
  }

  loanStatusTooltip() {
    if (this.loanDetailsData?.accountControlStatus && this.loanDetailsData.accountControlStatus !== 'NONE') {
      return this.accountStatusLabelKey();
    }
    if (this.loanDetailsData.chargedOff) {
      return 'Chargeoff';
    }
    if (this.loanDetailsData.inArrears) {
      return 'activeOverdue';
    }
    return this.loanDetailsData.status.code;
  }

  loanSubStatusTooltip() {
    if (this.isContractTermination(this.loanSubStatus)) {
      return 'contractTermination';
    }
    return '';
  }

  /**
   * Delete loan Account
   */
  private deleteLoanAccount() {
    const deleteGuarantorDialogRef = this.dialog.open(DeleteDialogComponent, {
      data: { deleteContext: `with loan id: ${this.loanId}` }
    });
    deleteGuarantorDialogRef.afterClosed().subscribe((response: any) => {
      if (response.delete) {
        this.loansService.deleteLoanAccount(this.loanId).subscribe(() => {
          this.router.navigate(['../../'], { relativeTo: this.route });
        });
      }
    });
  }

  /**
   * Handles simulation toggle
   */
  onSimulationToggle() {
    const isSimulation = this.loanDetailsData.isSimulation;
    const simulatedDate =
      isSimulation && this.simulatedDate
        ? this.dateUtils.formatDate(this.simulatedDate, this.settingsService.dateFormat)
        : null;
    const locale = this.settingsService.language.code;
    const dateFormat = this.settingsService.dateFormat;

    this.loansService
      .updateLoanSimulation(this.loanId, {
        isSimulation: isSimulation,
        simulatedDate: simulatedDate,
        dateFormat: dateFormat,
        locale: locale
      })
      .subscribe((response: any) => {
        this.loanDetailsData.isSimulation = response.changes.isSimulation;
        if (response.changes.simulatedDate) {
          this.simulatedDate = new Date(response.changes.simulatedDate);
          this.loanDetailsData.simulatedDate = response.changes.simulatedDate;
        } else if (!isSimulation) {
          this.simulatedDate = null;
          this.loanDetailsData.simulatedDate = null;
        }
        this.reload();
      });
  }

  /**
   * Handles simulated date change
   */
  onSimulatedDateChange() {
    if (this.simulatedDate) {
      const formattedDate = this.dateUtils.formatDate(this.simulatedDate, this.settingsService.dateFormat);
      const locale = this.settingsService.language.code;
      const dateFormat = this.settingsService.dateFormat;
      this.loansService
        .updateLoanSimulation(this.loanId, {
          isSimulation: true,
          simulatedDate: formattedDate,
          dateFormat: dateFormat,
          locale: locale
        })
        .subscribe((response: any) => {
          if (response.changes.simulatedDate) {
            this.simulatedDate = new Date(response.changes.simulatedDate);
            this.loanDetailsData.simulatedDate = response.changes.simulatedDate;
          }
        });
    }
  }

  /**
   * Runs simulation COB
   */
  runSimulationCOB() {
    if (!this.simulatedDate) {
      return;
    }
    this.loansService.runSimulationCOB(this.loanId).subscribe(() => {
      this.reload();
    });
  }

  /**
   * Cleans up simulation
   */
  cleanupSimulation() {
    const cleanupDialogRef = this.dialog.open(ConfirmationDialogComponent, {
      data: {
        heading: 'Cleanup Simulation',
        message:
          'Are you sure you want to cleanup the simulation? This will reverse all simulation transactions and reset the loan state.'
      }
    });
    cleanupDialogRef.afterClosed().subscribe((response: any) => {
      if (response.confirm) {
        this.loansService.cleanupSimulation(this.loanId).subscribe(() => {
          this.reload();
        });
      }
    });
  }

  /**
   * Refetches data for the component
   * TODO: Replace by a custom reload component instead of hard-coded back-routing.
   */
  private reload() {
    const clientId = this.clientId;
    const url: string = this.router.url;
    this.router
      .navigateByUrl(`/clients/${clientId}/loans-accounts`, { skipLocationChange: true })
      .then(() => this.router.navigate([url]));
  }

  private isContractTermination(substatus: OptionData): boolean {
    if (substatus == null) {
      return false;
    }
    return substatus.code === 'loanSubStatus.loanSubStatusType.contractTermination';
  }
}
