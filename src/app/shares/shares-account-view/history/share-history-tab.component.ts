import { ShareHistoryPaginator } from './share-history-paginator';
import { CurrencyPipe } from '@angular/common';
import { Component, DestroyRef, ElementRef, OnInit, ViewChild, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { MatPaginatorIntl, MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { TranslateService } from '@ngx-translate/core';
import { BehaviorSubject, Subject, combineLatest, of } from 'rxjs';
import { catchError, switchMap, tap } from 'rxjs/operators';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';
import {
  HistoryEvidence,
  HistoryQuery,
  ShareHistoryDetail,
  ShareHistoryEvent,
  ShareHistoryPage,
  ShareHistoryService
} from './share-history.service';
import { evidenceParams, evidenceRoute } from './share-history.logic';
import { historyMonths, historyQuery } from 'app/savings/savings-account-view/history/savings-history.logic';

@Component({
  selector: 'mifosx-share-history-tab',
  templateUrl: './share-history-tab.component.html',
  styleUrls: [
    '../../../savings/savings-account-view/history/savings-history-tab.component.scss',
    './share-history-tab.component.scss'
  ],
  imports: [
    ...STANDALONE_SHARED_IMPORTS,
    MatPaginatorModule,
    CurrencyPipe
  ],
  providers: [
    ShareHistoryService,
    { provide: MatPaginatorIntl, useClass: ShareHistoryPaginator }]
})
export class ShareHistoryTabComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly service = inject(ShareHistoryService);
  private readonly destroyRef = inject(DestroyRef);
  readonly translate = inject(TranslateService);
  readonly recordOnly = this.route.snapshot.data?.['recordOnly'] === true;
  private readonly refresh = new BehaviorSubject(0);
  private readonly selections = new Subject<{ accountId: string; eventId: string } | null>();

  @ViewChild('detailPanel') detailPanel?: ElementRef<HTMLElement>;

  accountId = '';
  query: HistoryQuery = { includeAccruals: false, category: 'all', fromDate: '', toDate: '', offset: 0, limit: 30 };
  page: ShareHistoryPage | null = null;
  detail: ShareHistoryDetail | null = null;
  selectedId = '';
  loading = true;
  detailLoading = false;
  error = '';
  detailError = '';

  /**
   * @businessCapability accounts.history role=participant
   */
  ngOnInit(): void {
    this.selections
      .pipe(
        tap(() => {
          this.detail = null;
          this.detailError = '';
        }),
        switchMap((selection) => {
          this.detailLoading = !!selection;
          return selection
            ? this.service.detail(selection.accountId, selection.eventId).pipe(
                catchError((error) => {
                  this.detailError = this.errorKey(error);
                  return of(null);
                })
              )
            : of(null);
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((detail) => {
        this.detail = detail;
        this.detailLoading = false;
      });

    combineLatest([
      this.route.parent!.paramMap,
      this.route.queryParamMap,
      this.refresh,
      this.route.paramMap
    ])
      .pipe(
        switchMap(
          ([
            params,
            queryParams
          ]) => {
            this.accountId = params.get('shareAccountId') || '';
            this.query = historyQuery(queryParams);
            this.loading = true;
            this.error = '';
            this.selections.next(null);
            return this.service.page(this.accountId, this.query).pipe(
              catchError((error) => {
                this.error = this.errorKey(error);
                return of(null);
              })
            );
          }
        ),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((page) => {
        this.page = page;
        this.loading = false;
        this.selectedId =
          (this.recordOnly
            ? `transaction:${this.route.snapshot.paramMap.get('transactionId')}`
            : this.route.snapshot.queryParamMap.get('event')) ||
          page?.events[0]?.id ||
          '';
        if (page && this.selectedId) this.loadDetail();
      });
  }

  get months() {
    return historyMonths(this.page?.events || [], this.translate.currentLang || 'en-US');
  }

  label(event: ShareHistoryEvent): string {
    const key = `shareHistory.events.${event.type}`;
    const label = this.translate.instant(key);
    return label === key ? `${this.translate.instant('shareHistory.unknownEvent')} (${event.type})` : label;
  }

  select(event: ShareHistoryEvent): void {
    void this.router
      .navigate([], { relativeTo: this.route, queryParams: { event: event.id }, queryParamsHandling: 'merge' })
      .then(() => {
        if (window.matchMedia?.('(max-width: 900px)').matches) this.detailPanel?.nativeElement.focus();
      });
  }

  filter(name: string, value: string | number | null): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { [name]: value || null, offset: null, event: null },
      queryParamsHandling: 'merge'
    });
  }

  paginate(event: PageEvent): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { offset: event.pageIndex * event.pageSize, limit: event.pageSize, event: null },
      queryParamsHandling: 'merge'
    });
  }

  reset(): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: {} });
  }

  reload(): void {
    this.service.invalidate();
    this.refresh.next(this.refresh.value + 1);
  }

  loadDetail(): void {
    this.selections.next({ accountId: this.accountId, eventId: this.selectedId });
  }

  accrualGroupOpen(events: ShareHistoryEvent[]): boolean {
    return events.some((event) => event.id === this.selectedId);
  }

  evidenceRoute = evidenceRoute;

  evidenceParams(evidence: HistoryEvidence): Record<string, string> | null {
    return evidenceParams(evidence);
  }

  fieldValue(key: string, value: string): string {
    const group = key;
    if (![
        'instrument',
        'direction',
        'status',
        'relationship',
        'status_enum',
        'is_active',
        'txn_type',
        'date_basis',
        'entry_type',
        'native_status',
        'imported'
      ].includes(group)) return value;
    const label = `shareHistory.values.${group}.${value}`;
    const translated = this.translate.instant(label);
    return translated === label ? value : translated;
  }

  private errorKey(error: { status?: number }): string {
    return error.status === 403 ? 'shareHistory.restricted' : 'shareHistory.loadError';
  }
}
