import { Component, Input, OnChanges, OnDestroy } from '@angular/core';
import { Subscription } from 'rxjs';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';
import { LoanRecoveryReceipt, RecoveryReceiptsService } from './recovery-receipts.service';

@Component({
  selector: 'mifosx-recovery-receipts',
  imports: [...STANDALONE_SHARED_IMPORTS],
  templateUrl: './recovery-receipts.component.html',
  styleUrls: ['./recovery-receipts.component.scss']
})
export class RecoveryReceiptsComponent implements OnChanges, OnDestroy {
  @Input() loanId: number | string;
  receipts: LoanRecoveryReceipt[] = [];
  loading = false;
  loadFailed = false;
  private subscriptions = new Subscription();
  private request = 0;
  constructor(private service: RecoveryReceiptsService) {
    this.subscriptions.add(
      this.service.receiptRecorded.subscribe((loanId) => {
        if (String(loanId) === String(this.loanId)) {
          this.refresh();
        }
      })
    );
  }
  ngOnChanges(): void {
    this.refresh();
  }
  refresh(): void {
    this.receipts = [];
    this.loadFailed = false;
    const request = ++this.request;
    if (!this.loanId) {
      return;
    }
    this.loading = true;
    this.subscriptions.add(
      this.service.list(this.loanId).subscribe({
        next: (receipts) => {
          if (request === this.request) {
            this.receipts = receipts;
            this.loading = false;
          }
        },
        error: () => {
          if (request === this.request) {
            this.loadFailed = true;
            this.loading = false;
          }
        }
      })
    );
  }
  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }
}
