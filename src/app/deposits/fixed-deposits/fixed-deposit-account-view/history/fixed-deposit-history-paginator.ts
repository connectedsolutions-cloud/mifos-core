import { DestroyRef, Injectable, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatPaginatorIntl } from '@angular/material/paginator';
import { TranslateService } from '@ngx-translate/core';

@Injectable()
export class FixedDepositHistoryPaginator extends MatPaginatorIntl {
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    super();
    this.updateLabels();
    this.translate.onLangChange.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.updateLabels());
    this.getRangeLabel = (page, size, total) =>
      this.translate.instant('fixedDepositHistory.range', {
        start: total ? page * size + 1 : 0,
        end: Math.min((page + 1) * size, total),
        total
      });
  }

  private updateLabels(): void {
    this.itemsPerPageLabel = this.translate.instant('fixedDepositHistory.itemsPerPage');
    this.nextPageLabel = this.translate.instant('fixedDepositHistory.nextPage');
    this.previousPageLabel = this.translate.instant('fixedDepositHistory.previousPage');
    this.firstPageLabel = this.translate.instant('fixedDepositHistory.firstPage');
    this.lastPageLabel = this.translate.instant('fixedDepositHistory.lastPage');
    this.changes.next();
  }
}
