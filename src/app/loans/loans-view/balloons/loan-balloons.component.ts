import { Component, EventEmitter, Input, OnChanges, Output, inject, DestroyRef } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { FormBuilder, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { SKIP_ERROR_HANDLER } from 'app/core/http/http-context.tokens';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';

export type BalloonComponent = 'principal' | 'interest' | 'fee' | 'penalty';
export interface BalloonAmounts {
  principal: number;
  interest: number;
  fee: number;
  penalty: number;
}
export interface BalloonOperation {
  id: number;
  loanId: number;
  accountNo: string;
  currency: string;
  name: string;
  status: string;
  dueDate: string;
  effectiveDate: string;
  preparedBy: number;
  validatedBy?: number;
  quoteHash: string;
  components: BalloonAmounts;
  outstanding: BalloonAmounts;
  reason: string;
  repaymentSource: string;
  review?: any;
  journalTransactionId?: string;
  repayments?: { transactionId: number; date: string; components: BalloonAmounts }[];
  canReverse?: boolean;
  reversalBlockers?: string[];
  reversalReason?: string;
}
export interface BalloonData {
  loanId?: number;
  clientId: number;
  accountNo: string;
  clientName: string;
  currency: string;
  businessDate: string;
  maturity: string;
  currentUserId: number;
  operations: BalloonOperation[];
  availableOverdue: BalloonAmounts;
  configuration: any;
  blockers: string[];
  canPrepare: boolean;
  canValidate: boolean;
}

@Component({
  selector: 'mifosx-loan-balloons',
  standalone: true,
  imports: [...STANDALONE_SHARED_IMPORTS],
  templateUrl: './loan-balloons.component.html',
  styleUrls: ['./loan-balloons.component.scss']
})
export class LoanBalloonsComponent implements OnChanges {
  @Input() loanId?: number;
  @Input() clientId?: number;
  @Input() revision: unknown;
  @Output() applied = new EventEmitter<void>();
  private http = inject(HttpClient);
  private fb = inject(FormBuilder);
  private destroyRef = inject(DestroyRef);
  private generation = 0;
  private quoteSerial = 0;
  private quotedRequest: any;
  private executionKeys = new Map<number, string>();
  data?: BalloonData;
  preview: any;
  error = '';
  busy = false;
  open = false;
  filter = '';
  reversalReasons: Record<number, string> = {};
  reversalReview?: number;
  readonly components: BalloonComponent[] = [
    'principal',
    'interest',
    'fee',
    'penalty'
  ];
  form = this.fb.group({
    name: [
      '',
      [
        Validators.required,
        Validators.maxLength(100)]
    ],
    reason: [
      '',
      [
        Validators.required,
        Validators.maxLength(1000)]
    ],
    repaymentSource: [
      '',
      [
        Validators.required,
        Validators.maxLength(1000)]
    ],
    dueDate: [
      '',
      Validators.required
    ],
    principal: [
      0,
      [
        Validators.required,
        Validators.min(0)]
    ],
    interest: [
      0,
      [
        Validators.required,
        Validators.min(0)]
    ],
    fee: [
      0,
      [
        Validators.required,
        Validators.min(0)]
    ],
    penalty: [
      0,
      [
        Validators.required,
        Validators.min(0)]
    ]
  });

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.preview = undefined;
      this.quotedRequest = undefined;
      this.quoteSerial++;
    });
  }

  ngOnChanges(): void {
    this.preview = undefined;
    this.quotedRequest = undefined;
    this.executionKeys.clear();
    this.data = undefined;
    this.form.reset({
      name: '',
      reason: '',
      repaymentSource: '',
      dueDate: '',
      principal: 0,
      interest: 0,
      fee: 0,
      penalty: 0
    });
    this.load();
  }

  get restructured(): boolean {
    return !!this.data?.operations.some((o) => o.status === 'EXECUTED' || o.status === 'REVERSED');
  }

  get visibleOperations(): BalloonOperation[] {
    const search = this.filter.trim().toLocaleLowerCase();
    return (this.data?.operations || []).filter(
      (o) =>
        !search ||
        [
          o.id,
          o.accountNo,
          o.name,
          o.status,
          o.dueDate,
          o.journalTransactionId
        ].some((v) =>
          String(v ?? '')
            .toLocaleLowerCase()
            .includes(search)
        )
    );
  }

  load(): void {
    if (!this.loanId && !this.clientId) return;
    const generation = ++this.generation;
    this.busy = true;
    this.error = '';
    const url = this.loanId ? `/loans/${this.loanId}/balloons` : `/clients/${this.clientId}/balloons`;
    this.http
      .get<BalloonData>(url, { context: new HttpContext().set(SKIP_ERROR_HANDLER, true) })
      .pipe(
        finalize(() => {
          if (generation === this.generation) this.busy = false;
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (data) => {
          if (generation !== this.generation) return;
          this.data = data;
          this.open = this.open || data.operations.some((o) => o.status === 'SUBMITTED');
          if (this.loanId && data.availableOverdue) {
            for (const component of this.components) {
              this.form.controls[component].setValidators([
                Validators.required,
                Validators.min(0),
                Validators.max(data.availableOverdue[component])]);
              this.form.controls[component].updateValueAndValidity({ emitEvent: false });
            }
          }
        },
        error: (error) => {
          if (generation === this.generation) this.error = this.message(error);
        }
      });
  }

  moveAll(): void {
    if (!this.data?.availableOverdue) return;
    this.form.patchValue(this.data.availableOverdue);
  }

  quote(): void {
    if (this.form.invalid || !this.loanId || this.busy) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const request = {
      name: value.name,
      reason: value.reason,
      repaymentSource: value.repaymentSource,
      dueDate: value.dueDate,
      components: { principal: value.principal, interest: value.interest, fee: value.fee, penalty: value.penalty }
    };
    const generation = this.generation;
    const quoteSerial = ++this.quoteSerial;
    this.preview = undefined;
    this.busy = true;
    this.error = '';
    this.http
      .post<any>(`/loans/${this.loanId}/balloons/quote`, request)
      .pipe(
        finalize(() => {
          this.busy = false;
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (result) => {
          if (generation === this.generation && quoteSerial === this.quoteSerial) {
            this.preview = result;
            this.quotedRequest = request;
          }
        },
        error: (error) => (this.error = this.message(error))
      });
  }

  submit(): void {
    if (!this.preview || !this.quotedRequest || this.busy) return;
    const request = { ...this.quotedRequest, quoteHash: this.preview.quoteHash };
    this.busy = true;
    this.http
      .post(`/loans/${this.loanId}/balloons`, request)
      .pipe(
        finalize(() => (this.busy = false)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: () => {
          this.preview = undefined;
          this.quotedRequest = undefined;
          this.load();
        },
        error: (error) => (this.error = this.message(error))
      });
  }

  validate(operation: BalloonOperation): void {
    if (this.busy || !this.canValidate(operation)) return;
    const key = this.executionKeys.get(operation.id) || crypto.randomUUID();
    this.executionKeys.set(operation.id, key);
    this.busy = true;
    this.error = '';
    this.http
      .post(`/loans/${operation.loanId || this.loanId}/balloons/${operation.id}?command=validate`, {
        quoteHash: operation.quoteHash,
        idempotencyKey: key
      })
      .pipe(
        finalize(() => (this.busy = false)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: () => {
          this.applied.emit();
          this.load();
        },
        error: (error) => (this.error = this.message(error))
      });
  }

  cancel(operation: BalloonOperation, reject: boolean): void {
    if (this.busy) return;
    this.busy = true;
    this.http
      .post(
        `/loans/${operation.loanId || this.loanId}/balloons/${operation.id}?command=${reject ? 'reject' : 'cancel'}`,
        {}
      )
      .pipe(
        finalize(() => (this.busy = false)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({ next: () => this.load(), error: (error) => (this.error = this.message(error)) });
  }

  reverse(operation: BalloonOperation): void {
    const reason = this.reversalReasons[operation.id]?.trim();
    if (this.busy || !reason || reason.length > 1000 || !operation.canReverse || operation.reversalBlockers?.length)
      return;
    this.busy = true;
    this.error = '';
    this.http
      .post(`/loans/${operation.loanId || this.loanId}/balloons/${operation.id}?command=reverse`, { reason })
      .pipe(
        finalize(() => (this.busy = false)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: () => {
          this.reversalReview = undefined;
          this.applied.emit();
          this.load();
        },
        error: (error) => (this.error = this.message(error))
      });
  }

  canValidate(operation: BalloonOperation): boolean {
    return (
      !!this.data?.canValidate && operation.status === 'SUBMITTED' && operation.preparedBy !== this.data.currentUserId
    );
  }

  total(amount?: BalloonAmounts): number {
    return this.components.reduce((sum, key) => sum + Number(amount?.[key] || 0), 0);
  }

  exportCsv(): void {
    const rows = [
      [
        'Balloon ID',
        'Loan account',
        'Status',
        'Currency',
        'Due date',
        'Principal',
        'Interest',
        'Fees',
        'Penalties',
        'Outstanding',
        'Journal'
      ],
      ...this.visibleOperations.map((o) => [
        o.id,
        o.accountNo || this.data?.accountNo,
        o.status,
        o.currency || this.data?.currency,
        o.dueDate,
        o.components.principal,
        o.components.interest,
        o.components.fee,
        o.components.penalty,
        this.total(o.outstanding),
        o.journalTransactionId || ''
      ])

    ];
    const csv = rows
      .map((row) =>
        row
          .map((value) => {
            const text = String(value ?? '');
            const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
            return `"${safe.replace(/"/g, '""')}"`;
          })
          .join(',')
      )
      .join('\r\n');
    const url = URL.createObjectURL(
      new Blob(
        [
          '\ufeff',
          csv
        ],
        { type: 'text/csv;charset=utf-8' }
      )
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = `balloon-cxc-${this.loanId || this.clientId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  private message(error: any): string {
    return (
      error?.error?.errors?.[0]?.defaultUserMessage ||
      error?.error?.defaultUserMessage ||
      'Balloon CxC could not be loaded. Refresh and try again.'
    );
  }
}
