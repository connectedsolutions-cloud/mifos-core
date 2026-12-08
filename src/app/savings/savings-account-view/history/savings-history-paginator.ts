import { DestroyRef, Injectable, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatPaginatorIntl } from '@angular/material/paginator';
import { TranslateService } from '@ngx-translate/core';

@Injectable()
export class SavingsHistoryPaginator extends MatPaginatorIntl {
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    super();
    this.updateLabels();
    this.translate.onLangChange.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.updateLabels());
    this.getRangeLabel = (page, size, total) =>
      this.translate.instant('savingsHistory.range', {
        start: total ? page * size + 1 : 0,
        end: Math.min((page + 1) * size, total),
        total
      });
  }

  private updateLabels(): void {
    this.itemsPerPageLabel = this.translate.instant('savingsHistory.itemsPerPage');
    this.nextPageLabel = this.translate.instant('savingsHistory.nextPage');
    this.previousPageLabel = this.translate.instant('savingsHistory.previousPage');
    this.firstPageLabel = this.translate.instant('savingsHistory.firstPage');
    this.lastPageLabel = this.translate.instant('savingsHistory.lastPage');
    this.changes.next();
  }
}
