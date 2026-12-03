import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { forkJoin, of, firstValueFrom } from 'rxjs';
import { catchError, map, switchMap, take } from 'rxjs/operators';
import { CommitteeFunding, DisbursalReversalService } from 'app/loans/disbursal-reversal.service';
import { LoansService } from 'app/loans/loans.service';
import { FormatNumberPipe } from '../../../pipes/format-number.pipe';
import { DateFormatPipe } from '../../../pipes/date-format.pipe';
import { RecoveryReceiptsComponent } from 'app/loans/recovery-receipts/recovery-receipts.component';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';
import {
  LoanHistoryEvent,
  LoanHistoryMonth,
  LoanHistoryRail,
  LoanHistorySource,
  buildLoanHistory,
  collectPredecessorChain,
  loanHistoryTransactions,
  presentLoanHistory,
  loanHistoryRail,
  LoanHistoryBlock,
  LoanPredecessorLink
} from './loan-history.logic';

@Component({
  selector: 'mifosx-loan-history-tab',
  templateUrl: './loan-history-tab.component.html',
  styleUrls: ['./loan-history-tab.component.scss'],
  imports: [
    ...STANDALONE_SHARED_IMPORTS,
    RecoveryReceiptsComponent,
    FormatNumberPipe,
    DateFormatPipe
  ]
})
export class LoanHistoryTabComponent implements OnInit {
  blocks: LoanHistoryBlock[] = [];
  recoveryLoanId = '';
  committeeFunding: CommitteeFunding | null = null;
  private readonly reversals = inject(DisbursalReversalService);
  rail: LoanHistoryRail = { nextDue: null, nextAmount: null, balloonAmount: null };
  selectedId: string | null = null;
  predecessors: LoanPredecessorLink[] = [];

  private readonly route = inject(ActivatedRoute);
  private readonly loansService = inject(LoansService);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    const parent = this.route.parent;
    if (!parent) {
      return;
    }
    parent.paramMap
      .pipe(
        switchMap((params) => {
          const loanId = params.get('loanId') || '';
          this.recoveryLoanId = loanId;
          return forkJoin({
            loan: parent.data.pipe(
              take(1),
              map((data) => data['loanDetailsData'])
            ),
            delinquencyTags: this.loansService.getDelinquencyTags(loanId).pipe(catchError(() => of([]))),
            delinquencyActions: this.loansService.getDelinquencyActions(loanId).pipe(catchError(() => of([]))),
            accountStatusHistory: this.loansService.getAccountStatusHistory(loanId).pipe(catchError(() => of([]))),
            freezeHistory: this.loansService.getLoanFreezeHistory(loanId).pipe(catchError(() => of([]))),
            balloons: this.loansService.getLoanBalloons(loanId).pipe(catchError(() => of(null))),
            reschedules: this.loansService.loanRescheduleRequests(loanId).pipe(catchError(() => of([]))),
            transactions: this.loansService.getLoanTransactions(loanId).pipe(catchError(() => of([]))),
            committeeFunding: this.reversals.committeeFunding(loanId).pipe(catchError(() => of(null)))
          });
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((source) => {
        this.committeeFunding = source.committeeFunding;
        const loan = {
          ...source.loan,
          transactions: loanHistoryTransactions(source.loan?.transactions, source.transactions)
        };
        const events = buildLoanHistory({ ...source, loan } as LoanHistorySource);
        this.blocks = presentLoanHistory(events, this.translate.currentLang || 'es-MX');
        this.rail = loanHistoryRail(source.loan, source.balloons);
        this.selectedId = events.find((event) => event.portions)?.id ?? events[0]?.id ?? null;
        this.predecessors = [];
        collectPredecessorChain(source.loan, (predecessorId) =>
          firstValueFrom(
            this.loansService.getLoanAccountDetails(String(predecessorId)).pipe(catchError(() => of(null)))
          )
        ).then((links) => {
          this.predecessors = links;
        });
      });
  }

  select(event: LoanHistoryEvent): void {
    this.selectedId = event.id;
  }
}
