import { Component, EventEmitter, HostListener, Input, OnChanges, Output, inject, DestroyRef } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { TranslateService } from '@ngx-translate/core';
import { FormBuilder, FormsModule, Validators } from '@angular/forms';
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

const balloonBlockerKeys: Record<string, string> = {
  'Resolve the outstanding balloon before creating another': 'balloon.blocker.outstanding',
  'Resolve later payments, accruals or restructuring events before reversing this balloon':
    'balloon.blocker.reversalDependencies'
};

@Component({
  selector: 'mifosx-loan-balloons',
  standalone: true,
  imports: [
    ...STANDALONE_SHARED_IMPORTS,
    FormsModule
  ],
  templateUrl: './loan-balloons.component.html',
  styleUrls: ['./loan-balloons.component.scss']
})
export class LoanBalloonsComponent implements OnChanges {
  @Input() loanId?: number;
  @Input() clientId?: number;
  @Input() revision: unknown;
  @Output() applied = new EventEmitter<void>();
  private http = inject(HttpClient);
  private translate = inject(TranslateService);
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
  setupOpen = false;
  dialogStep: 'amounts' | 'terms' | 'review' = 'amounts';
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
      if (this.dialogStep === 'review') this.dialogStep = 'terms';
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

  get headingId(): string {
    return 'balloon-heading-' + (this.loanId ? 'loan-' + this.loanId : 'client-' + this.clientId);
  }

  get statements(): BalloonOperation[] {
    return (this.data?.operations || [])
      .filter((operation) => operation.status === 'SUBMITTED' || operation.status === 'EXECUTED')
      .slice()
      .sort((left, right) => right.id - left.id);
  }

  get canCreate(): boolean {
    return !!this.loanId && !!this.data?.canPrepare && !this.data.blockers?.length;
  }

  get moveTotal(): number {
    const value = this.form.getRawValue();
    return this.components.reduce((sum, key) => sum + Number(value[key] || 0), 0);
  }

  get canContinueAmounts(): boolean {
    return this.moveTotal > 0 && this.components.every((key) => this.form.controls[key].valid);
  }

  get showAmountError(): boolean {
    return this.components.some((key) => this.form.controls[key].invalid && this.form.controls[key].touched);
  }

  get maxDueDate(): string | null {
    const days = Number(this.data?.configuration?.maximumExtensionDays);
    const start = this.data?.businessDate;
    if (!start || !Number.isFinite(days)) return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(start);
    if (!match) return null;
    const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
  }

  get reversalTarget(): BalloonOperation | undefined {
    return (this.data?.operations || []).find((operation) => operation.id === this.reversalReview);
  }

  @HostListener('document:keydown.escape')
  closeOnEscape(): void {
    if (this.busy) return;
    if (this.reversalReview) {
      this.reversalReview = undefined;
      return;
    }
    if (this.setupOpen) this.setupOpen = false;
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
            this.dialogStep = 'review';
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
          this.setupOpen = false;
          this.dialogStep = 'amounts';
          this.applied.emit();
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
      .subscribe({
        next: () => {
          this.applied.emit();
          this.load();
        },
        error: (error) => (this.error = this.message(error))
      });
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
    return !!this.data?.canValidate && operation.status === 'SUBMITTED';
  }

  total(amount?: BalloonAmounts): number {
    return this.components.reduce((sum, key) => sum + Number(amount?.[key] || 0), 0);
  }

  displayedAmounts(operation: BalloonOperation): BalloonAmounts {
    return operation.status === 'SUBMITTED' ? operation.components : operation.outstanding;
  }

  paid(operation: BalloonOperation): number {
    if (operation.status === 'SUBMITTED') return 0;
    return Math.max(0, this.total(operation.components) - this.total(operation.outstanding));
  }

  currencyCode(operation?: BalloonOperation): string {
    return operation?.currency || this.data?.currency || '';
  }

  blockerText(blocker: string): string {
    const key = balloonBlockerKeys[blocker];
    if (!key) return blocker;
    const translated = this.translate.instant(key);
    return translated && translated !== key ? translated : blocker;
  }

  formatDate(value?: string | null): string {
    if (!value) return '';
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
    if (!match) return value;
    const locale = this.translate.currentLang || this.translate.getDefaultLang() || 'es-MX';
    return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(
      new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    );
  }

  openSetup(): void {
    if (!this.canCreate || this.busy) return;
    this.error = '';
    this.preview = undefined;
    this.quotedRequest = undefined;
    this.dialogStep = 'amounts';
    this.setupOpen = true;
  }

  closeSetup(): void {
    if (this.busy) return;
    this.setupOpen = false;
  }

  closeReversal(): void {
    if (this.busy) return;
    this.reversalReview = undefined;
  }

  continueToTerms(): void {
    if (!this.canContinueAmounts) {
      this.components.forEach((key) => this.form.controls[key].markAsTouched());
      return;
    }
    this.dialogStep = 'terms';
  }

  onSetupSubmit(): void {
    if (this.dialogStep === 'amounts') {
      this.continueToTerms();
      return;
    }
    this.quote();
  }

  private message(error: any): string {
    return (
      error?.error?.errors?.[0]?.defaultUserMessage ||
      error?.error?.defaultUserMessage ||
      'Balloon CxC could not be loaded. Refresh and try again.'
    );
  }
}
