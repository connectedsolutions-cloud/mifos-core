import { Component, Input, OnChanges } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormBuilder, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { SettingsService } from 'app/settings/settings.service';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';

export interface RefinancingOperation {
  available: boolean;
  legacy?: boolean;
  retainedRepaymentAmount?: number;
  loanId: number;
  operationId?: number;
  voucherId?: number;
  reversalDate?: string;
  clientId?: number;
  clientName?: string;
  operationDate?: string;
  proceedsMode?: string;
  currencyCode?: string;
  payoutEntitlement?: number;
  deliveredAmount?: number;
  returnedAmount?: number;
  outstandingCash?: number;
  undeliveredAmount?: number;
  reversed?: boolean;
  canReverse?: boolean;
  blockers: string[];
  predecessors?: {
    loanId: number;
    amount: number;
    principal?: number;
    interest?: number;
    fees?: number;
    penalties?: number;
  }[];
  cashMovements?: {
    id: number;
    type: string;
    amount: number;
    date: string;
    externalId: string;
    note?: string;
    voucherId?: number;
  }[];
}

@Component({
  selector: 'mifosx-refinancing',
  standalone: true,
  imports: [...STANDALONE_SHARED_IMPORTS],
  templateUrl: './refinancing.component.html'
})
export class RefinancingComponent implements OnChanges {
  @Input({ required: true }) loanId: number;
  @Input() reviewOnly = false;
  @Input() revision: unknown;
  operation: RefinancingOperation;
  busy = false;
  failed = false;
  private requestId: string | null = null;
  private requestPayload: string | null = null;
  form = this.fb.group({
    transactionAmount: [
      null as
        | number
        | null,
      [
        Validators.required,
        Validators.min(0.000001)]

    ],
    transactionDate: [
      this.settingsService.businessDate.toLocaleDateString('en-CA'),
      Validators.required
    ],
    note: [
      '',
      [
        Validators.required,
        Validators.maxLength(1000)]
    ]
  });
  constructor(
    private http: HttpClient,
    private fb: FormBuilder,
    private settingsService: SettingsService
  ) {}
  ngOnChanges(): void {
    this.load();
  }
  load(): void {
    this.failed = false;
    this.http
      .get<RefinancingOperation>(`/loans/${this.loanId}/refinancing`, { params: { _: String(Date.now()) } })
      .subscribe({
        next: (op) => (this.operation = op),
        error: () => (this.failed = true)
      });
  }
  blockerMessage(blocker: string): string {
    if (blocker === 'cash.return.required') {
      return 'refinancing.returnRequired';
    }
    if (blocker.startsWith('later.activity.loan.')) {
      return 'refinancing.laterLoanActivity';
    }
    if (blocker.startsWith('later.activity.savings.')) {
      return 'refinancing.laterSavingsActivity';
    }
    if (blocker === 'accounting.entries.changed') {
      return 'refinancing.changedJournals';
    }
    return 'refinancing.legacyReview';
  }
  blockerAccount(blocker: string): string {
    return blocker.startsWith('later.activity.') ? blocker.split('.').pop() : '';
  }
  move(returned: boolean): void {
    if (this.form.invalid || this.busy || !this.operation?.available || this.operation.reversed) {
      return;
    }
    const payload = { ...this.form.getRawValue(), dateFormat: 'yyyy-MM-dd', locale: 'en' };
    const identity = JSON.stringify({ returned, payload });
    if (this.requestPayload !== identity) {
      this.requestId = crypto.randomUUID();
      this.requestPayload = identity;
    }
    this.busy = true;
    this.http
      .post(`/loans/${this.loanId}?command=${returned ? 'returnRefinance' : 'payoutRefinance'}`, {
        ...payload,
        externalId: this.requestId
      })
      .pipe(finalize(() => (this.busy = false)))
      .subscribe({
        next: () => {
          this.requestId = null;
          this.requestPayload = null;
          this.form.controls.transactionAmount.reset();
          this.load();
        },
        error: () => this.load()
      });
  }
}
