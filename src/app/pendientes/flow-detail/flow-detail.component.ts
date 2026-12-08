import { take } from 'rxjs/operators';
import { CashierSession, CashierSessionService } from '../../teller/cashier-session.service';
import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { CommonModule, NgComponentOutlet } from '@angular/common';
import { TranslateService } from '@ngx-translate/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatListModule } from '@angular/material/list';
import { LoaderComponent } from 'app/shared/loader/loader.component';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { PendientesService } from '../pendientes.service';
import { ConfirmationDialogComponent } from '../../shared/confirmation-dialog/confirmation-dialog.component';
import {
  CompleteStepNextDialogComponent,
  CompleteStepNextDialogData
} from '../complete-step-next-dialog/complete-step-next-dialog.component';
import { AuthenticationService } from '../../core/authentication/authentication.service';
import { ComiteOtorgamientoService } from '../../comite-otorgamiento/comite-otorgamiento.service';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { TreasuryService } from '../../treasury/treasury.service';
import { FormsModule } from '@angular/forms';
import { getBlockComponent, referenceBlocksFor } from './step-blocks/block-registry';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';
import { EmployeeBadgeComponent } from 'app/shared/employee-badge/employee-badge.component';
import { UsersService } from 'app/users/users.service';
import { loggedUserDisplayName } from 'app/core/utils/logged-user-display-name';
import { comiteSessionId, notesForStep, personFromDisplayName } from '../pending-item.logic';

/** Step name -> list of detail blocks (key + i18n label key) to show in the step card. */
const STEP_DETAIL_BLOCKS: Record<string, Array<{ key: string; labelKey: string; amountLabelKey?: string }>> = {
  recepcion_caja_cierre_cuentas_por_cobrar: [
    { key: 'comite_disbursement_sum', labelKey: 'labels.pendientes.totalDisbursementComiteSession' }],
  transferencia_cheque_boveda: [
    { key: 'comite_disbursement_sum', labelKey: 'labels.pendientes.totalDisbursementComiteSession' }],
  approve_cash_transfer: [
    { key: 'vault_transfer_info', labelKey: 'labels.pendientes.vaultTransferInfo' }],
  'requerir-fondos': [
    {
      key: 'vault_transfer_info',
      labelKey: 'labels.pendientes.vaultToCashierRequest',
      amountLabelKey: 'labels.pendientes.amountRequested'
    }
  ]
};

@Component({
  selector: 'mifosx-flow-detail',
  templateUrl: './flow-detail.component.html',
  styleUrls: ['./flow-detail.component.scss'],
  standalone: true,
  imports: [
    CommonModule,
    NgComponentOutlet,
    MatButtonModule,
    MatIconModule,
    MatCardModule,
    MatListModule,
    LoaderComponent,
    MatDialogModule,
    MatFormFieldModule,
    MatSelectModule,
    FormsModule,
    RouterModule,
    EmployeeBadgeComponent,
    ...STANDALONE_SHARED_IMPORTS
  ]
})
export class FlowDetailComponent implements OnInit {
  flow: any;
  loading = true;
  error: string | null = null;

  /** When stepId query is present, only this step is shown; otherwise all flow.steps. */
  displaySteps: any[] = [];
  receivingCashier: CashierSession | null = null;
  receivingCashierLoading = false;
  treasuryBanks: any[] = [];
  treasuryBankSelections: Record<number, number | null> = {};
  treasuryBanksLoading = true;
  treasuryBanksError = false;

  /** Step id -> block key -> { value, loading, error } for step-specific detail blocks. */
  stepBlockData: Record<number, Record<string, { value?: unknown; loading?: boolean; error?: string }>> = {};
  noteDrafts: Record<number, string> = {};
  noteSaving = false;
  assigneeEditorStepId: number | null = null;
  assigneeDraft: number | null = null;
  assigneeSaving = false;
  assigneeUsers: Array<{ id: number; displayName: string }> = [];
  assigneeUsersLoading = false;
  readonly person = personFromDisplayName;
  readonly notesForStep = notesForStep;
  readonly referenceBlocksFor = referenceBlocksFor;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private pendientesService: PendientesService,
    private translate: TranslateService,
    private dialog: MatDialog,
    private authenticationService: AuthenticationService,
    private comiteOtorgamientoService: ComiteOtorgamientoService,
    private treasuryService: TreasuryService,
    private cdr: ChangeDetectorRef,
    private cashierSessionService: CashierSessionService,
    private usersService: UsersService
  ) {}

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.loadFlow(+id);
      return;
    }
    const stepId = this.route.snapshot.paramMap.get('stepId');
    if (stepId) {
      this.loadStandaloneStep(+stepId);
      return;
    }
    this.loading = false;
  }

  private loadFlow(id: number, skipCache = false): void {
    this.loading = true;
    this.pendientesService.getFlow(id, true, skipCache).subscribe({
      next: (data) => {
        this.flow = data;
        this.stepBlockData = {};
        const steps = Array.isArray(this.flow?.steps) ? this.flow.steps : [];
        steps.forEach((step: any) => this.loadStepBlockData(step));
        this.applyStepIdFilter();
        if (this.displaySteps.some((step) => this.isCashierReception(step) && !this.isStepFinished(step))) {
          this.loadReceivingCashier();
        }
        this.loadTreasuryBanks();
        this.error = null;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.error =
          err?.error?.errors?.[0]?.defaultUserMessage ||
          err.message ||
          this.translate.instant('labels.text.Error loading flow');
        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }

  private loadStandaloneStep(stepId: number): void {
    this.loading = true;
    this.pendientesService.getStep(stepId).subscribe({
      next: (step) => {
        this.flow = { steps: [step] };
        this.stepBlockData = {};
        this.loadStepBlockData(step);
        this.displaySteps = [step];
        if (this.isCashierReception(step) && !this.isStepFinished(step)) {
          this.loadReceivingCashier();
        }
        this.loadTreasuryBanks();
        this.error = null;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.error =
          err?.error?.errors?.[0]?.defaultUserMessage ||
          err.message ||
          this.translate.instant('labels.text.Error loading flow');
        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }

  isCashierReception(step: any): boolean {
    return step?.name === 'recepcion_caja_cierre_cuentas_por_cobrar';
  }

  loadReceivingCashier(): void {
    this.receivingCashierLoading = true;
    this.receivingCashier = null;
    this.cashierSessionService
      .getActiveSession({ skipCache: true })
      .pipe(take(1))
      .subscribe({
        next: (session) => {
          this.receivingCashier = session;
          this.receivingCashierLoading = false;
          this.cdr.markForCheck();
        },
        error: () => {
          this.receivingCashierLoading = false;
          this.cdr.markForCheck();
        }
      });
  }

  cashierReceptionReady(step: any): boolean {
    return !this.isCashierReception(step) || (!this.receivingCashierLoading && this.receivingCashier != null);
  }

  completeStep(step: any): void {
    if (!this.cashierReceptionReady(step)) {
      this.error = this.translate.instant('labels.pendientes.cashierSessionRequired');
      return;
    }
    const treasury = this.treasuryPayload(step);
    if (treasury === null) {
      return;
    }
    if (this.hasExistingNextStep(this.flow, step)) {
      this.pendientesService.completeStep(step.id, treasury).subscribe({
        next: () => this.refreshFlow(),
        error: (err) => {
          this.error =
            err?.error?.errors?.[0]?.defaultUserMessage ||
            err.message ||
            this.translate.instant('labels.text.Error completing step');
        }
      });
      return;
    }
    this.resolveNextStepDetails(step, (nextStepDetails) => {
      if (this.isLastStepInBlueprint(nextStepDetails)) {
        this.pendientesService.completeStep(step.id, treasury).subscribe({
          next: () => this.refreshFlow(),
          error: (err) => {
            this.error =
              err?.error?.errors?.[0]?.defaultUserMessage ||
              err.message ||
              this.translate.instant('labels.text.Error completing step');
          }
        });
        return;
      }
      const credentials = this.authenticationService.getCredentials();
      const officeId = credentials?.officeId != null && credentials.officeId !== 0 ? credentials.officeId : null;
      if (officeId == null) {
        this.error = this.translate.instant('labels.text.Current user office is required to complete this step');
        return;
      }
      const dialogRef = this.dialog.open(CompleteStepNextDialogComponent, {
        data: nextStepDetails,
        width: '400px'
      });
      this.subscribeToCompleteDialog(dialogRef, step, officeId);
    });
  }

  loadTreasuryBanks(): void {
    if (
      !this.flow?.steps?.some((step: any) => step.name === 'transferencia_cheque_boveda' && !this.isStepFinished(step))
    ) {
      this.treasuryBanksLoading = false;
      return;
    }
    this.treasuryBanksLoading = true;
    this.treasuryBanksError = false;
    this.treasuryService.getBankPicker(true).subscribe({
      next: (banks) => {
        this.treasuryBanks = Array.isArray(banks) ? banks : [];
        this.treasuryBanksLoading = false;
        this.flow.steps.forEach((step: any) => this.selectDefaultBank(step));
        this.cdr.markForCheck();
      },
      error: () => {
        this.treasuryBanks = [];
        this.treasuryBanksLoading = false;
        this.treasuryBanksError = true;
        this.cdr.markForCheck();
      }
    });
  }

  banksForStep(step: any): any[] {
    const amount = this.getBlockData(step.id, 'comite_disbursement_sum');
    const currency = (amount?.value as any)?.currencyCode;
    if (!currency || amount?.loading || amount?.error) return [];
    return this.treasuryBanks.filter((bank) => bank.currencyCode === currency && bank.active !== false);
  }

  bankSelectionReady(step: any): boolean {
    return (
      !this.treasuryBanksLoading &&
      !this.treasuryBanksError &&
      this.banksForStep(step).some((bank) => Number(bank.id) === this.treasuryBankSelections[step.id])
    );
  }

  private selectDefaultBank(step: any): void {
    if (step.name !== 'transferencia_cheque_boveda' || this.isStepFinished(step)) return;
    const options = this.banksForStep(step);
    let savedId: number | null = null;
    try {
      const references = typeof step.references === 'string' ? JSON.parse(step.references) : step.references;
      const id = Number(references?.treasuryBankAccountId);
      if (Number.isSafeInteger(id) && id > 0) savedId = id;
    } catch {
      /* Invalid references cannot supply a bank default. */
    }
    const preferred = this.treasuryBankSelections[step.id] ?? savedId;
    this.treasuryBankSelections[step.id] = options.some((bank) => Number(bank.id) === preferred)
      ? preferred
      : options.length === 1
        ? Number(options[0].id)
        : null;
  }

  bankLabel(bank: any): string {
    return this.treasuryService.bankLabel(bank);
  }

  private treasuryPayload(step: any): { treasuryBankAccountId?: number } | null {
    if (step?.name !== 'transferencia_cheque_boveda') {
      return {};
    }
    if (!this.bankSelectionReady(step)) {
      this.error = this.translate.instant('labels.text.treasury.chooseBank');
      return null;
    }
    return { treasuryBankAccountId: this.treasuryBankSelections[step.id]! };
  }

  /** True when there is no next step in the blueprint (current step is the last). */
  private isLastStepInBlueprint(nextStepDetails: CompleteStepNextDialogData): boolean {
    return !nextStepDetails?.nextStepName;
  }

  /**
   * Resolves next step name and description from the flow's blueprint (if any),
   * then invokes the callback with dialog data to show in the complete-step-next dialog.
   */
  private resolveNextStepDetails(step: any, callback: (data: CompleteStepNextDialogData) => void): void {
    const blueprintId = this.flow?.pendingFlowBlueprintId;
    if (blueprintId == null) {
      callback({});
      return;
    }
    this.pendientesService.getBlueprint(blueprintId).subscribe({
      next: (blueprint: { steps?: string }) => {
        const details = this.getNextStepFromBlueprint(blueprint?.steps, step?.name);
        callback(details);
      },
      error: () => callback({})
    });
  }

  private getNextStepFromBlueprint(
    stepsJson: string | undefined,
    currentStepName: string | undefined
  ): CompleteStepNextDialogData {
    if (!stepsJson || currentStepName == null) return {};
    try {
      const steps: Array<{ name?: string; description?: string }> = JSON.parse(stepsJson);
      if (!Array.isArray(steps)) return {};
      const idx = steps.findIndex((s: any) => (s?.name ?? '') === currentStepName);
      if (idx < 0 || idx + 1 >= steps.length) return {};
      const next = steps[idx + 1];
      return {
        nextStepName: next?.name ?? undefined,
        nextStepDescription: next?.description ?? undefined
      };
    } catch {
      return {};
    }
  }

  private subscribeToCompleteDialog(
    dialogRef: {
      afterClosed: () => import('rxjs').Observable<
        { responsableUserId: number; dueDate: Date | null; description?: string } | undefined
      >;
    },
    step: any,
    officeId: number
  ): void {
    dialogRef
      .afterClosed()
      .subscribe((result: { responsableUserId: number; dueDate: Date | null; description?: string } | undefined) => {
        if (result == null) return;
        const treasury = this.treasuryPayload(step);
        if (treasury === null) return;
        const nextStep: { responsableUserId: number; dueDate?: string | Date; officeId: number; description?: string } =
          {
            responsableUserId: result.responsableUserId,
            dueDate: result.dueDate ?? undefined,
            officeId,
            description: result.description
          };
        this.pendientesService
          .completeStep(step.id, {
            nextStep,
            ...treasury
          })
          .subscribe({
            next: () => this.refreshFlow(),
            error: (err) => {
              this.error =
                err?.error?.errors?.[0]?.defaultUserMessage ||
                err.message ||
                this.translate.instant('labels.text.Error completing step');
            }
          });
      });
  }

  private refreshFlow(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.loadFlow(+id, true);
      return;
    }
    const stepId = this.route.snapshot.paramMap.get('stepId');
    if (stepId) {
      this.loadStandaloneStep(+stepId);
    }
  }

  cancelStep(step: any): void {
    const dialogRef = this.dialog.open(ConfirmationDialogComponent, {
      data: {
        heading: this.translate.instant('labels.buttons.CancelarPendiente'),
        dialogContext: this.translate.instant('labels.dialogContext.Confirm cancel pending step'),
        type: 'Critical'
      }
    });
    dialogRef.afterClosed().subscribe((response: { confirm?: boolean }) => {
      if (response?.confirm) {
        this.pendientesService.cancelStep(step.id).subscribe({
          next: () => this.refreshFlow(),
          error: (err) => {
            this.error =
              err?.error?.errors?.[0]?.defaultUserMessage ||
              err.message ||
              this.translate.instant('labels.text.Error canceling step');
          }
        });
      }
    });
  }

  /** True if the current user is the step's assigned responsable (only they can Complete/Cancel). */
  isResponsableForStep(step: any): boolean {
    const currentUserId = this.authenticationService.getCredentials()?.userId;
    if (currentUserId == null) return false;
    const responsableId = step?.responsableUserId != null ? Number(step.responsableUserId) : null;
    return responsableId != null && currentUserId === responsableId;
  }

  canComplete(step: any): boolean {
    if (!this.isResponsableForStep(step)) return false;
    if (step.status === 'completed') return false;
    if (step.status === 'cancelado') return false;
    if (!step.previousStepId) return true;
    const prev = this.flow?.steps?.find((s: any) => s.id === step.previousStepId);
    return prev?.status === 'completed';
  }

  canCancel(step: any): boolean {
    if (!this.isResponsableForStep(step)) return false;
    if (step.status === 'completed') return false;
    if (step.status === 'cancelado') return false;
    if (!step.previousStepId) return true;
    const prev = this.flow?.steps?.find((s: any) => s.id === step.previousStepId);
    return prev?.status === 'completed';
  }

  getNextPendingStep(flow: any, step: any): any {
    return flow?.steps?.find((s: any) => s.previousStepId === step.id);
  }

  hasExistingNextStep(flow: any, step: any): boolean {
    return this.getNextPendingStep(flow, step) != null;
  }

  isLastStep(flow: any, step: any): boolean {
    return !this.hasExistingNextStep(flow, step);
  }

  isStepFinished(step: any): boolean {
    return step?.status === 'completed' || step?.status === 'cancelado';
  }

  back(): void {
    this.router.navigate(['/pendientes']);
  }

  statusLabelKey(step: any): string {
    if (step?.status === 'completed') {
      return 'labels.text.Completed';
    }
    if (step?.status === 'cancelado') {
      return 'labels.text.Cancelled';
    }
    return 'labels.pendientes.statusOpen';
  }

  isDueToday(value?: string | null): boolean {
    if (!value) {
      return false;
    }
    const due = new Date(value);
    const today = new Date();
    return (
      due.getFullYear() === today.getFullYear() &&
      due.getMonth() === today.getMonth() &&
      due.getDate() === today.getDate()
    );
  }

  startAssigneeEdit(step: any): void {
    this.assigneeEditorStepId = step.id;
    this.assigneeDraft = step.responsableUserId ?? null;
    if (this.assigneeUsers.length || this.assigneeUsersLoading) {
      return;
    }
    this.assigneeUsersLoading = true;
    this.usersService.getUsers().subscribe({
      next: (users) => {
        const list = Array.isArray(users) ? users : (users?.pageItems ?? []);
        this.assigneeUsers = list.map((user: any) => ({
          id: user.id,
          displayName: loggedUserDisplayName(user)
        }));
        this.assigneeUsersLoading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.assigneeUsersLoading = false;
        this.error = this.translate.instant('labels.pendientes.assigneeLoadFailed');
        this.cdr.markForCheck();
      }
    });
  }

  cancelAssigneeEdit(): void {
    this.assigneeEditorStepId = null;
    this.assigneeDraft = null;
  }

  saveAssignee(step: any): void {
    if (this.assigneeDraft == null || this.assigneeSaving) {
      return;
    }
    this.assigneeSaving = true;
    this.pendientesService.updateStep(step.id, { responsableUserId: this.assigneeDraft }).subscribe({
      next: (updated) => {
        this.replaceStep(updated);
        this.assigneeSaving = false;
        this.cancelAssigneeEdit();
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.assigneeSaving = false;
        this.error =
          err?.error?.errors?.[0]?.defaultUserMessage ||
          err.message ||
          this.translate.instant('labels.pendientes.assigneeSaveFailed');
        this.cdr.markForCheck();
      }
    });
  }

  addNote(step: any): void {
    const text = (this.noteDrafts[step.id] || '').trim();
    if (!text || this.noteSaving) {
      return;
    }
    this.noteSaving = true;
    this.pendientesService.updateStep(step.id, { addNote: text }).subscribe({
      next: (updated) => {
        this.replaceStep(updated);
        this.noteDrafts[step.id] = '';
        this.noteSaving = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.noteSaving = false;
        this.error =
          err?.error?.errors?.[0]?.defaultUserMessage ||
          err.message ||
          this.translate.instant('labels.pendientes.noteSaveFailed');
        this.cdr.markForCheck();
      }
    });
  }

  private replaceStep(updated: any): void {
    const steps = Array.isArray(this.flow?.steps) ? this.flow.steps : [];
    this.flow = {
      ...this.flow,
      steps: steps.map((step: any) => (step.id === updated.id ? { ...step, ...updated } : step))
    };
    this.applyStepIdFilter();
  }

  /** True when the URL had a stepId query (used to show "step not found" if filter returned empty). */
  get hasStepIdQuery(): boolean {
    const p = this.route.snapshot.queryParamMap.get('stepId');
    return p != null && p !== '';
  }

  /** Applies optional stepId query param: show only that step, or all steps if absent/invalid. */
  private applyStepIdFilter(): void {
    const stepIdParam = this.route.snapshot.queryParamMap.get('stepId');
    const steps = Array.isArray(this.flow?.steps) ? this.flow.steps : [];
    if (stepIdParam != null && stepIdParam !== '') {
      const stepId = +stepIdParam;
      const match = Number.isFinite(stepId) ? steps.find((s: any) => s.id === stepId) : null;
      this.displaySteps = match != null ? [match] : [];
    } else {
      this.displaySteps = steps;
    }
  }

  /** Resolves block component for NgComponentOutlet (from block-registry). */
  getBlockComponent = getBlockComponent;

  getStepBlocks(step: any): Array<{ key: string; labelKey: string; amountLabelKey?: string }> {
    const name = (step?.name ?? step?.stepName ?? '')?.trim?.() ?? '';
    if (!name) return [];
    return STEP_DETAIL_BLOCKS[name] ?? [];
  }

  getBlockData(stepId: number, blockKey: string): { value?: unknown; loading?: boolean; error?: string } | undefined {
    return this.stepBlockData[stepId]?.[blockKey];
  }

  private loadStepBlockData(step: any): void {
    const blocks = this.getStepBlocks(step);
    if (blocks.length === 0) return;
    const stepId = step.id;
    const initial: Record<string, { value?: unknown; loading?: boolean; error?: string }> = {};
    blocks.forEach((block) => {
      initial[block.key] = { loading: true };
    });
    this.stepBlockData = { ...this.stepBlockData, [stepId]: initial };
    blocks.forEach((block) => {
      if (block.key === 'comite_disbursement_sum') {
        this.loadComiteDisbursementSumBlock(step, stepId, block.key);
      } else if (block.key === 'vault_transfer_info') {
        this.loadVaultTransferInfoBlock(step, stepId, block.key);
      }
    });
  }

  private loadComiteDisbursementSumBlock(step: any, stepId: number, blockKey: string): void {
    const sessionId = comiteSessionId(step);
    if (sessionId == null || sessionId <= 0) {
      this.setBlockData(stepId, blockKey, {
        loading: false,
        error: this.translate.instant('labels.pendientes.noSessionLinked')
      });
      return;
    }
    const officeId = step.officeId ?? this.authenticationService.getCredentials()?.officeId ?? undefined;
    this.comiteOtorgamientoService.getApprovedLoansDisbursementSum(sessionId, officeId).subscribe({
      next: (data) => {
        this.setBlockData(stepId, blockKey, { loading: false, value: data });
      },
      error: (err) => {
        this.setBlockData(stepId, blockKey, {
          loading: false,
          error:
            err?.error?.errors?.[0]?.defaultUserMessage ??
            err?.message ??
            this.translate.instant('labels.text.Error loading data')
        });
      }
    });
  }

  private loadVaultTransferInfoBlock(step: any, stepId: number, blockKey: string): void {
    const references = step?.references;
    if (references == null || typeof references !== 'string' || references.trim() === '') {
      this.setBlockData(stepId, blockKey, {
        loading: false,
        error: this.translate.instant('labels.pendientes.noTransferData')
      });
      return;
    }
    let root: Record<string, unknown>;
    try {
      root = JSON.parse(references) as Record<string, unknown>;
    } catch {
      this.setBlockData(stepId, blockKey, {
        loading: false,
        error: this.translate.instant('labels.pendientes.noTransferData')
      });
      return;
    }
    const amountRaw = root?.amount;
    let amount: number | null = null;
    if (typeof amountRaw === 'number' && !Number.isNaN(amountRaw)) {
      amount = amountRaw;
    } else if (typeof amountRaw === 'string') {
      const parsed = parseFloat(amountRaw);
      if (!Number.isNaN(parsed)) amount = parsed;
    }
    const currencyCode = root?.currencyCode != null ? String(root.currencyCode).trim() : '';
    if (amount == null || amount <= 0 || currencyCode === '') {
      this.setBlockData(stepId, blockKey, {
        loading: false,
        error: this.translate.instant('labels.pendientes.noTransferData')
      });
      return;
    }
    const notes =
      (step?.note != null && String(step.note).trim() !== '' ? String(step.note).trim() : null) ??
      (this.flow?.description != null && String(this.flow.description).trim() !== ''
        ? String(this.flow.description).trim()
        : null) ??
      '';
    this.setBlockData(stepId, blockKey, {
      loading: false,
      value: { amount, currencyCode, notes: notes || undefined }
    });
  }

  private setBlockData(
    stepId: number,
    blockKey: string,
    data: { value?: unknown; loading?: boolean; error?: string }
  ): void {
    this.stepBlockData = {
      ...this.stepBlockData,
      [stepId]: { ...this.stepBlockData[stepId], [blockKey]: data }
    };
    const step = this.flow?.steps?.find((item: any) => item.id === stepId);
    if (step) this.selectDefaultBank(step);
  }
}
