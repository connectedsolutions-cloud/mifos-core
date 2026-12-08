import { DestroyRef, Injectable, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatPaginatorIntl } from '@angular/material/paginator';
import { TranslateService } from '@ngx-translate/core';

@Injectable()
export class ShareHistoryPaginator extends MatPaginatorIntl {
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    super();
    this.updateLabels();
    this.translate.onLangChange.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.updateLabels());
    this.getRangeLabel = (page, size, total) =>
      this.translate.instant('shareHistory.range', {
        start: total ? page * size + 1 : 0,
        end: Math.min((page + 1) * size, total),
        total
      });
  }

  private updateLabels(): void {
    this.itemsPerPageLabel = this.translate.instant('shareHistory.itemsPerPage');
    this.nextPageLabel = this.translate.instant('shareHistory.nextPage');
    this.previousPageLabel = this.translate.instant('shareHistory.previousPage');
    this.firstPageLabel = this.translate.instant('shareHistory.firstPage');
    this.lastPageLabel = this.translate.instant('shareHistory.lastPage');
    this.changes.next();
  }
}
