import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { forkJoin, of, firstValueFrom } from 'rxjs';
import { catchError, map, switchMap, take } from 'rxjs/operators';
import { LoansService } from 'app/loans/loans.service';
import { FormatNumberPipe } from '../../../pipes/format-number.pipe';
import { DateFormatPipe } from '../../../pipes/date-format.pipe';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';
import {
  LoanHistoryEvent,
  LoanHistoryMonth,
  LoanHistoryRail,
  LoanHistorySource,
  buildLoanHistory,
  collectPredecessorChain,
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
    FormatNumberPipe,
    DateFormatPipe
  ]
})
export class LoanHistoryTabComponent implements OnInit {
  blocks: LoanHistoryBlock[] = [];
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
            reschedules: this.loansService.loanRescheduleRequests(loanId).pipe(catchError(() => of([])))
          });
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((source) => {
        const events = buildLoanHistory(source as LoanHistorySource);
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
