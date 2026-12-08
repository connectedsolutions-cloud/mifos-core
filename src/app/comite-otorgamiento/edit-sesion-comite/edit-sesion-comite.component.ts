import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { openAppRouteInNewTab } from 'app/core/utils/open-app-route';
import { MatDialog } from '@angular/material/dialog';
import { ComiteOtorgamientoService } from '../comite-otorgamiento.service';
import { comiteApplyErrorText } from '../comite-apply-error';
import { CrearPendienteTransferirFondosDialogComponent } from '../crear-pendiente-transferir-fondos-dialog/crear-pendiente-transferir-fondos-dialog.component';
import { ConfirmationDialogComponent } from '../../shared/confirmation-dialog/confirmation-dialog.component';
import { MatTableDataSource } from '@angular/material/table';
import { STANDALONE_SHARED_IMPORTS } from '../../standalone-shared.module';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatDialogModule } from '@angular/material/dialog';
import { EmployeeBadgeComponent } from '../../shared/employee-badge/employee-badge.component';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { UsersService } from '../../users/users.service';
import { firstValueFrom, forkJoin, of } from 'rxjs';
import { switchMap, map, catchError } from 'rxjs/operators';
import { AuthenticationService } from '../../core/authentication/authentication.service';
import { LoansService } from '../../loans/loans.service';
import { TranslateService } from '@ngx-translate/core';
import { loggedUserDisplayName } from '../../core/utils/logged-user-display-name';

interface CommitteePerson {
  id: number;
  firstName: string;
  lastName: string;
  displayName: string;
  color: string;
  staffId: number | string;
}

/** Mifos native/demo emails to exclude from participants list */
const EXCLUDED_USER_EMAILS = [
  'demomfi@mifos.org',
  'email@email.com'
];

@Component({
  selector: 'mifosx-edit-sesion-comite',
  templateUrl: './edit-sesion-comite.component.html',
  styleUrls: ['./edit-sesion-comite.component.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatTableModule,
    MatButtonModule,
    MatCheckboxModule,
    MatSelectModule,
    MatFormFieldModule,
    MatDialogModule,
    EmployeeBadgeComponent,
    ...STANDALONE_SHARED_IMPORTS
  ]
})
export class EditSesionComiteComponent implements OnInit {
  session: any;
  approvedLoansDataSource = new MatTableDataSource<any>([]);
  pendingLoansDataSource = new MatTableDataSource<any>([]);

  approvedLoansColumns = [
    'accountNo',
    'clientName',
    'principal',
    'staffName'
  ];
  finishedLoansColumns = [
    'accountNo',
    'clientName',
    'principal',
    'staffName',
    'selectedBy'
  ];
  finishedLoansDataSource = new MatTableDataSource<any>([]);
  pendingLoansColumns = [
    'select',
    'accountNo',
    'clientName',
    'principal',
    'interest',
    'totalAmount',
    'staffName',
    'pickedBy'
  ];

  sessionId: number;
  applyError: string | null = null;
  actionInProgress = false;
  refreshingPicks = false;
  selectedLoans: Set<number> = new Set();
  unanimouslyApprovedLoanIds: Set<number> = new Set();
  users: any[] = [];
  private pickerCacheKey = '';
  private pickersByLoan = new Map<number, CommitteePerson[]>();

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private location: Location,
    private dialog: MatDialog,
    private service: ComiteOtorgamientoService,
    private usersService: UsersService,
    private loansService: LoansService,
    private authenticationService: AuthenticationService,
    private translate: TranslateService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.sessionId = +this.route.snapshot.paramMap.get('id');
    this.loadUsers();
    forkJoin({
      session: this.service.getSession(this.sessionId, true),
      pending: this.service.getPendingLoans()
    }).subscribe({
      next: ({ session, pending }) => {
        const raw = pending || [];
        const readyForComite = raw.filter(
          (loan: any) => loan.readyForComite === true || loan.ready_for_comite === true
        );
        this.setPendingLoans(readyForComite);
        this.applyLoadedSession(session);
      },
      error: (err) => {
        console.error('Error loading session or pending loans:', err);
      }
    });
  }

  loadSession(): void {
    this.service.getSession(this.sessionId, true).subscribe({
      next: (response: any) => {
        this.applyLoadedSession(response);
      },
      error: (err) => console.error('Error loading session:', err)
    });
  }

  /** Reload votes from every participant, including people working on other computers. */
  refreshPicks(): void {
    if (this.refreshingPicks) {
      return;
    }
    this.refreshingPicks = true;
    forkJoin({
      session: this.service.getSession(this.sessionId, true),
      pending: this.service.getPendingLoans()
    }).subscribe({
      next: ({ session, pending }) => {
        const readyForComite = (pending || []).filter(
          (loan: any) => loan.readyForComite === true || loan.ready_for_comite === true
        );
        this.setPendingLoans(readyForComite);
        this.applyLoadedSession(session);
        this.refreshingPicks = false;
      },
      error: (err) => {
        console.error('Error refreshing committee picks:', err);
        this.refreshingPicks = false;
        this.cdr.detectChanges();
      }
    });
  }

  /** Replace the session from a live response so status-driven controls rebind. */
  private applyLoadedSession(session: any): void {
    this.session = session ? { ...session } : session;
    this.syncSelectedLoansFromSession();
    this.updateApprovedLoans();
    this.cdr.detectChanges();
  }

  loadPendingLoans(): void {
    this.service.getPendingLoans().subscribe((response: any) => {
      const raw = response || [];
      const readyForComite = raw.filter((loan: any) => loan.readyForComite === true || loan.ready_for_comite === true);
      this.setPendingLoans(readyForComite);
    });
  }

  private setPendingLoans(loans: any[]): void {
    const previous = new Map(
      (this.pendingLoansDataSource.data || []).map((loan: any) => [
        Number(loan.id),
        loan
      ])
    );
    const merged = (loans || []).map((loan: any) => {
      const prior = previous.get(Number(loan.id));
      if (prior?.interestCharged == null || prior?.totalRepayment == null) {
        return loan;
      }
      return { ...loan, interestCharged: prior.interestCharged, totalRepayment: prior.totalRepayment };
    });
    this.pendingLoansDataSource.data = merged;
    this.loadLoanAmounts(merged);
  }

  private loadLoanAmounts(loans: any[]): void {
    const missing = (loans || []).filter((loan) => loan?.interestCharged == null || loan?.totalRepayment == null);
    if (!missing.length) {
      return;
    }
    forkJoin(
      missing.map((loan) =>
        this.loansService.getLoanRepaymentTotals(loan.id).pipe(
          map((totals) => ({ id: Number(loan.id), ...totals })),
          catchError(() => of({ id: Number(loan.id), interestCharged: null, totalRepayment: null }))
        )
      )
    ).subscribe((rows) => {
      const byId = new Map(
        rows.map((row) => [
          row.id,
          row
        ])
      );
      this.pendingLoansDataSource.data = this.pendingLoansDataSource.data.map((loan: any) => {
        const extra = byId.get(Number(loan.id));
        if (!extra || extra.interestCharged == null || extra.totalRepayment == null) {
          return loan;
        }
        return { ...loan, interestCharged: extra.interestCharged, totalRepayment: extra.totalRepayment };
      });
      this.cdr.detectChanges();
    });
  }

  syncSelectedLoansFromSession(): void {
    const currentUserId = this.authenticationService.getCredentials()?.userId;
    if (!this.session?.selection || currentUserId == null) {
      return;
    }
    const ids = new Set<number>();
    for (const s of this.session.selection) {
      const uid = s.appuserId ?? s.appuser_id;
      if (uid !== currentUserId) continue;
      const lid = s.selectedId ?? s.selected_id;
      if (lid != null) ids.add(Number(lid));
    }
    this.selectedLoans = ids;
  }

  updateApprovedLoans(): void {
    const raw = this.session?.unanimouslyApprovedLoanIds;
    this.unanimouslyApprovedLoanIds = new Set(Array.isArray(raw) ? raw.map((id: number) => Number(id)) : []);
    const pending = this.pendingLoansDataSource.data || [];
    const approved = pending.filter((loan: any) => this.unanimouslyApprovedLoanIds.has(Number(loan.id)));
    // Replace data source with new instance so MatTable picks up changes
    this.approvedLoansDataSource = new MatTableDataSource<any>([...approved]);

    // Update finished loans data source if session is applied
    if (this.session?.status === 'applied') {
      this.updateFinishedLoansFromSelection();
    }
  }

  updateFinishedLoansFromSelection(): void {
    if (!this.session?.selection || !Array.isArray(this.session.selection)) {
      this.finishedLoansDataSource = new MatTableDataSource<any>([]);
      return;
    }

    // Group selections by loan ID and collect who selected each loan
    const loanSelectionsMap = new Map<number, { loanId: number; selectedByUserIds: number[] }>();
    for (const s of this.session.selection) {
      const loanId = Number(s.selectedId ?? s.selected_id);
      if (loanId == null || isNaN(loanId)) continue;

      if (!loanSelectionsMap.has(loanId)) {
        loanSelectionsMap.set(loanId, { loanId, selectedByUserIds: [] });
      }
      const userId = s.appuserId ?? s.appuser_id;
      if (userId != null) {
        loanSelectionsMap.get(loanId)!.selectedByUserIds.push(Number(userId));
      }
    }

    // Build the display data with loan details and who selected them.
    // Use explicit keys (accountNo, clientName, principal, clientStaffName) to support
    // both camelCase and snake_case from backend (LoanAccountData vs JSON).
    const pending = this.pendingLoansDataSource.data || [];
    const have: any[] = [];
    const needFetch: { loanId: number; selectedByNames: string }[] = [];

    for (const [
      loanId,
      selectionInfo
    ] of loanSelectionsMap) {
      const selectedByNames = selectionInfo.selectedByUserIds
        .map((uid) => {
          const user = this.users.find((u) => u.id === uid);
          return user?.displayName || `User ${uid}`;
        })
        .join(', ');

      const loan = pending.find((l: any) => Number(l.id) === loanId);
      if (loan) {
        have.push({
          id: loan.id ?? loanId,
          clientId: loan.clientId ?? loan.client_id,
          accountNo: loan.accountNo ?? loan.account_no ?? '-',
          clientName: loan.clientName ?? loan.client_name ?? '-',
          principal: loan.principal ?? '-',
          clientStaffName: loan.clientStaffName ?? loan.client_staff_name ?? '-',
          selectedBy: selectedByNames || '-'
        });
      } else {
        needFetch.push({ loanId, selectedByNames });
      }
    }

    if (needFetch.length === 0) {
      this.finishedLoansDataSource = new MatTableDataSource<any>([...have]);
      return;
    }

    // Fetch loan details for selection entries not in pending (e.g. session finished)
    forkJoin(
      needFetch.map(({ loanId, selectedByNames }) =>
        this.loansService.getLoanAccountDetails(String(loanId)).pipe(
          map((d: any) => ({
            id: d.id ?? loanId,
            clientId: d.clientId ?? d.client_id ?? null,
            accountNo: d.accountNo ?? d.account_no ?? '-',
            clientName: d.clientName ?? d.client_name ?? '-',
            principal: d.principal ?? '-',
            clientStaffName: d.clientStaffName ?? d.client_staff_name ?? '-',
            selectedBy: selectedByNames || '-'
          })),
          catchError(() =>
            of({
              id: loanId,
              clientId: null,
              accountNo: `Loan #${loanId}`,
              clientName: '-',
              principal: '-',
              clientStaffName: '-',
              selectedBy: selectedByNames || '-'
            })
          )
        )
      )
    ).subscribe({
      next: (fetched) => {
        this.finishedLoansDataSource = new MatTableDataSource<any>([
          ...have,
          ...fetched
        ]);
        this.cdr.detectChanges();
      },
      error: () => {
        const fallbacks = needFetch.map(({ loanId, selectedByNames }) => ({
          id: loanId,
          clientId: null as number | null,
          accountNo: `Loan #${loanId}`,
          clientName: '-',
          principal: '-',
          clientStaffName: '-',
          selectedBy: selectedByNames || '-'
        }));
        this.finishedLoansDataSource = new MatTableDataSource<any>([
          ...have,
          ...fallbacks
        ]);
        this.cdr.detectChanges();
      }
    });
  }

  isUnanimouslyApproved(loanId: number): boolean {
    return this.unanimouslyApprovedLoanIds.has(loanId);
  }

  toggleLoanSelection(loanId: number): void {
    const wasSelected = this.selectedLoans.has(loanId);
    if (wasSelected) {
      this.selectedLoans.delete(loanId);
    } else {
      this.selectedLoans.add(loanId);
    }

    const selections = Array.from(this.selectedLoans).map((id) => ({
      selected_id: id,
      selected_from_table_name: 'm_loan'
    }));

    this.service
      .updateSelections(this.sessionId, { selection: selections })
      .pipe(switchMap(() => this.service.getSession(this.sessionId, true)))
      .subscribe({
        next: (session) => {
          this.session = session;
          this.syncSelectedLoansFromSession();
          this.updateApprovedLoans();
          this.cdr.detectChanges();
        },
        error: (err) => {
          if (wasSelected) {
            this.selectedLoans.add(loanId);
          } else {
            this.selectedLoans.delete(loanId);
          }
          console.error('Error updating selections:', err);
          this.cdr.detectChanges();
        }
      });
  }

  async startSession(): Promise<void> {
    if (this.actionInProgress || this.session?.status !== 'created') {
      return;
    }
    this.actionInProgress = true;
    this.applyError = null;
    this.cdr.detectChanges();
    try {
      await firstValueFrom(this.service.startSession(this.sessionId));
      const session = await this.pollSessionUntilStatusChanges('started');
      this.applyLoadedSession(session);
    } catch (error) {
      console.error('Error starting session:', error);
      this.loadSession();
    } finally {
      this.actionInProgress = false;
      this.cdr.detectChanges();
    }
  }

  /**
   * Polls the session until the status changes to the expected status.
   * Uses exponential backoff with a maximum timeout.
   * Returns a Promise that resolves with the session when status matches.
   */
  private async pollSessionUntilStatusChanges(
    expectedStatus: string,
    maxAttempts: number = 15,
    initialDelay: number = 200
  ): Promise<any> {
    const maxDelay = 1000; // Maximum delay between attempts (1 second)

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      // Calculate delay with exponential backoff (capped at maxDelay)
      const delay = Math.min(initialDelay * Math.pow(1.5, attempt), maxDelay);

      // Wait before polling (except on first attempt)
      if (attempt > 0) {
        await new Promise((resolve) => setTimeout(resolve, delay));
      }

      try {
        // Fetch the current session
        const session = await firstValueFrom(this.service.getSession(this.sessionId, true));

        // If status matches expected status, return the session
        if (session?.status === expectedStatus) {
          return session;
        }

        // If this is the last attempt, return the session anyway
        if (attempt === maxAttempts - 1) {
          console.warn(
            `Polling timeout: Status did not change to '${expectedStatus}' after ${maxAttempts} attempts. Current status: ${session?.status}`
          );
          return session;
        }
      } catch (error) {
        // If there's an error fetching the session, log it but continue polling
        console.error(`Error fetching session on attempt ${attempt + 1}:`, error);

        // If this is the last attempt, throw the error
        if (attempt === maxAttempts - 1) {
          throw error;
        }
      }
    }

    // This should never be reached, but TypeScript requires it
    throw new Error('Polling failed: Maximum attempts reached');
  }

  submitSession(): void {
    this.service.submitSession(this.sessionId).subscribe(() => {
      this.loadSession();
    });
  }

  applyApprovals(): void {
    console.debug('[COMTE-DEBUG] Apply Approvals clicked', { sessionId: this.sessionId });
    this.applyError = null;
    this.service.applySession(this.sessionId).subscribe({
      next: () => {
        console.debug('[COMTE-DEBUG] Apply session completed successfully', { sessionId: this.sessionId });
        this.applyError = null;
        this.loadSession();
      },
      error: (err) => {
        console.error('[COMTE-DEBUG] Apply session failed', { sessionId: this.sessionId, error: err });
        this.applyError = comiteApplyErrorText(err?.error, (key, params) => this.translate.instant(key, params));
        this.cdr.detectChanges();
      }
    });
  }

  dismissApplyError(): void {
    this.applyError = null;
  }

  canUndoSession(): boolean {
    return this.session?.status === 'started';
  }

  canDeleteSession(): boolean {
    const status = this.session?.status;
    return status === 'created' || status === 'started' || status === 'closed';
  }

  deleteDisabledReason(): string {
    if (this.canDeleteSession()) {
      return '';
    }
    return 'An applied session cannot be deleted because its loan approvals remain';
  }

  confirmUndoSession(): void {
    if (!this.canUndoSession() || this.actionInProgress) {
      return;
    }
    const returningToCreated = this.session.status === 'started';
    const dialogRef = this.dialog.open(ConfirmationDialogComponent, {
      data: {
        heading: 'Undo Session',
        dialogContext: returningToCreated
          ? 'Return this session to created and clear its start time and loan selections'
          : 'Reopen this closed session',
        type: 'Mild'
      }
    });
    dialogRef.afterClosed().subscribe((response: { confirm?: boolean }) => {
      if (response?.confirm) {
        this.undoSession(returningToCreated ? 'created' : 'started');
      }
    });
  }

  confirmDeleteSession(): void {
    if (!this.canDeleteSession() || this.actionInProgress) {
      return;
    }
    const dialogRef = this.dialog.open(ConfirmationDialogComponent, {
      data: {
        heading: 'Delete Session',
        dialogContext: 'Permanently delete this comité session',
        type: 'Critical'
      }
    });
    dialogRef.afterClosed().subscribe((response: { confirm?: boolean }) => {
      if (response?.confirm) {
        this.deleteSession();
      }
    });
  }

  private undoSession(expectedStatus: string): void {
    this.actionInProgress = true;
    this.applyError = null;
    this.service.undoSession(this.sessionId).subscribe({
      next: async () => {
        try {
          const session = await this.pollSessionUntilStatusChanges(expectedStatus);
          this.applyLoadedSession(session);
        } catch (error) {
          console.error('Error reloading session after undo:', error);
          this.loadSession();
        } finally {
          this.actionInProgress = false;
          this.cdr.detectChanges();
        }
      },
      error: (err) => {
        this.actionInProgress = false;
        this.applyError = this.actionErrorText(err);
        this.cdr.detectChanges();
      }
    });
  }

  private deleteSession(): void {
    this.actionInProgress = true;
    this.applyError = null;
    this.service.deleteSession(this.sessionId).subscribe({
      next: () => {
        this.router.navigate(['/comite-otorgamiento']);
      },
      error: (err) => {
        this.actionInProgress = false;
        this.applyError = this.actionErrorText(err);
        this.cdr.detectChanges();
      }
    });
  }

  private actionErrorText(err: any): string {
    const first = err?.error?.errors?.[0];
    return (
      first?.defaultUserMessage || err?.error?.defaultUserMessage || err?.message || 'The action could not be completed'
    );
  }

  get fundingPendingFlowIds(): number[] {
    return this.session?.fundingPendingFlowIds ?? [];
  }

  get canCreateCashFunding(): boolean {
    const rows = this.session?.disbursalSummary;
    return (
      this.fundingPendingFlowIds.length === 0 &&
      Array.isArray(rows) &&
      rows.length > 0 &&
      rows.every((row: any) => row.unknownMethodCount === 0 && row.missingAmountCount === 0) &&
      rows.filter((row: any) => Number(row.cashAmount) > 0).length === 1
    );
  }

  openCrearPendienteTransferirFondosDialog(): void {
    if (!this.canCreateCashFunding || this.actionInProgress) {
      return;
    }
    this.actionInProgress = true;
    const dialogRef = this.dialog.open(CrearPendienteTransferirFondosDialogComponent, {
      width: '500px',
      data: { sessionId: this.sessionId }
    });
    dialogRef.afterClosed().subscribe((result) => {
      this.actionInProgress = false;
      if (result) {
        if (result.id) {
          this.session.fundingPendingFlowIds = [result.id];
        }
        this.loadSession();
      }
    });
  }

  isLoanSelected(loanId: number): boolean {
    return this.selectedLoans.has(loanId);
  }

  loadUsers(): void {
    this.usersService.getUsers().subscribe({
      next: (response: any) => {
        // Handle both array response and paginated response
        const usersArray = Array.isArray(response) ? response : response.pageItems || [];
        const excludedSet = new Set(EXCLUDED_USER_EMAILS.map((e) => e.toLowerCase()));
        // Map users to include displayName, filter out Mifos native/demo accounts
        this.users = usersArray
          .filter((user: any) => !excludedSet.has((user.email || '').toLowerCase()))
          .map((user: any) => ({
            ...user,
            displayName: loggedUserDisplayName(user)
          }));
      },
      error: (error) => {
        console.error('Error loading users:', error);
        this.users = [];
      }
    });
  }

  onParticipantsChange(selectedParticipantIds: number[]): void {
    if (this.isParticipantsEditable()) {
      this.service.updateSession(this.sessionId, { integrantes: selectedParticipantIds }).subscribe({
        next: () => {
          this.loadSession();
        },
        error: (error) => {
          console.error('Error updating participants:', error);
        }
      });
    }
  }

  isParticipantsEditable(): boolean {
    if (!this.session) {
      return false;
    }
    const status = this.session.status;
    // Only editable when status is "created"
    // Locked when status is "started", "closed", or "applied"
    return status === 'created';
  }

  onSessionNameChange(): void {
    if (this.session && this.session.status === 'created') {
      this.service.updateSession(this.sessionId, { name: this.session.name }).subscribe({
        next: () => {
          // Optionally reload session to get updated data from server
          // this.loadSession();
        },
        error: (error) => {
          console.error('Error updating session name:', error);
          // Reload session to revert to original name on error
          this.loadSession();
        }
      });
    }
  }

  columnLabel(column: string): string {
    const labels: Record<string, string> = {
      accountNo: 'Account',
      clientName: 'Client',
      principal: 'Principal',
      interest: 'Interest',
      totalAmount: 'Total',
      staffName: 'Staff',
      pickedBy: 'Picked'
    };
    return labels[column] || column;
  }

  showsReview(): boolean {
    const status = this.session?.status;
    return status !== 'finished' && status !== 'applied';
  }

  sessionSteps(): { label: string; state: 'done' | 'current' | 'upcoming' }[] {
    const status = this.session?.status;
    let index = 0;
    if (status === 'started' || status === 'closed') {
      index = 1;
    }
    if (status === 'applied' || status === 'finished') {
      index = 2;
    }
    return [
      'Created',
      'Started',
      'Applied'
    ].map((label, stepIndex) => {
      let state: 'done' | 'current' | 'upcoming' = 'upcoming';
      if (stepIndex < index) {
        state = 'done';
      } else if (stepIndex === index) {
        state = 'current';
      }
      return { label, state };
    });
  }

  nextActionTitle(): string {
    switch (this.session?.status) {
      case 'created':
        return 'Next: start the session';
      case 'started':
        return 'Next: apply approvals';
      case 'closed':
        return 'Session closed';
      case 'applied':
        return 'Approvals applied';
      case 'finished':
        return 'Session finished';
      default:
        return 'Session';
    }
  }

  nextActionDetail(): string {
    switch (this.session?.status) {
      case 'created':
        return 'Starting opens voting. Apply Approvals stays unavailable until the session is started.';
      case 'started':
        return 'Apply the loans everyone has approved, or undo the session to clear its start and selections.';
      case 'closed':
        return 'This session is closed. Delete stays available while it has no recorded committee funding.';
      case 'applied':
        return this.translate.instant(
          this.fundingPendingFlowIds.length ? 'disbursalFlow.pendingExists' : 'disbursalFlow.approvalsSaved'
        );
      case 'finished':
        return 'These are the loans selected in this session.';
      default:
        return '';
    }
  }

  creator(): CommitteePerson | null {
    const id = Number(this.session?.creatorId ?? this.session?.creator_id);
    if (!Number.isFinite(id)) {
      return null;
    }
    const person = this.personForUser(id);
    if (!person.firstName && !person.lastName && this.session?.creatorName) {
      return { ...person, displayName: this.session.creatorName };
    }
    return person;
  }

  participantCount(): number {
    const ids = this.session?.integrantes;
    return Array.isArray(ids) ? ids.length : 0;
  }

  participants(): CommitteePerson[] {
    const ids: number[] = Array.isArray(this.session?.integrantes) ? this.session.integrantes : [];
    return ids.map((id) => this.personForUser(id));
  }

  formatPrincipal(value: unknown): string {
    const amount = Number(value);
    if (!Number.isFinite(amount)) {
      return value == null || value === '' ? '-' : String(value);
    }
    try {
      return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
    } catch {
      return `$${amount.toFixed(2)}`;
    }
  }

  loanMoney(loan: any, column: string): string {
    const value = column === 'interest' ? loan?.interestCharged : loan?.totalRepayment;
    const amount = Number(value);
    if (!Number.isFinite(amount)) {
      return '-';
    }
    const code = loan?.currency?.code || 'USD';
    try {
      return new Intl.NumberFormat('en-US', { style: 'currency', currency: code }).format(amount);
    } catch {
      return amount.toFixed(2);
    }
  }

  loanPickers(loanId: number): CommitteePerson[] {
    const selection = Array.isArray(this.session?.selection) ? this.session.selection : [];
    const members = Array.isArray(this.session?.integrantes) ? this.session.integrantes : [];
    const key = `${JSON.stringify(selection)}|${JSON.stringify(members)}|${this.users.length}`;
    if (key !== this.pickerCacheKey) {
      const memberIds = new Set(members.map((id: number) => Number(id)));
      const grouped = new Map<number, CommitteePerson[]>();
      for (const item of selection) {
        const selectedLoanId = Number(item.selectedId ?? item.selected_id);
        const userId = Number(item.appuserId ?? item.appuser_id);
        if (!Number.isFinite(selectedLoanId) || !memberIds.has(userId)) {
          continue;
        }
        const people = grouped.get(selectedLoanId) || [];
        if (!people.some((person) => person.id === userId)) {
          people.push(this.personForUser(userId));
        }
        grouped.set(selectedLoanId, people);
      }
      this.pickersByLoan = grouped;
      this.pickerCacheKey = key;
    }
    return this.pickersByLoan.get(Number(loanId)) || [];
  }

  private personForUser(id: number): CommitteePerson {
    const user = this.users.find((item) => item.id === id);
    const staff = user?.staff;
    return {
      id,
      firstName: staff?.firstname || user?.firstname || '',
      lastName: staff?.lastname || user?.lastname || '',
      displayName: staff?.displayName || user?.displayName || `User ${id}`,
      color: staff?.badgeColor || user?.badgeColor || '',
      staffId: staff?.id || user?.staffId || id
    };
  }

  selectedCountLabel(): string {
    const count = this.approvedLoansDataSource?.data?.length || 0;
    return count === 1 ? '1 loan' : `${count} loans`;
  }

  selectedPrincipalTotal(): string | null {
    const loans = this.approvedLoansDataSource?.data || [];
    let sum = 0;
    let numeric = 0;
    for (const loan of loans) {
      const amount = Number(loan?.principal);
      if (Number.isFinite(amount)) {
        sum += amount;
        numeric += 1;
      }
    }
    if (!numeric || numeric !== loans.length) {
      return null;
    }
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(sum);
  }

  openLoanDetails(loan: any): void {
    if (loan && loan.clientId && loan.id) {
      openAppRouteInNewTab(this.router, this.location, [
        '/clients',
        loan.clientId,
        'loans-accounts',
        loan.id,
        'general'
      ]);
    }
  }
}
