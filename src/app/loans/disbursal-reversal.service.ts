import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface ReversalJournal {
  id?: number;
  journalEntryId?: number;
  transactionId?: string;
  voucherId?: number;
  refNum?: string;
  stage?: string;
  accountId: number;
  accountCode?: string;
  accountName?: string;
  officeId: number;
  currencyCode?: string;
  date?: string;
  transactionDate?: string;
  debit?: boolean;
  type?: string;
  amount: number;
}
export interface CommitteeFunding {
  loanId: number;
  available: boolean;
  manualReviewRequired: boolean;
  readiness?: 'PREPARED' | 'READY_AT_CASHIER' | 'REVERSED';
  canReverse: boolean;
  blockers: string[];
  operationId?: number;
  sessionId?: number;
  operationDate?: string;
  readyDate?: string;
  currencyCode?: string;
  amount?: number;
  entries?: ReversalJournal[];
  reversalDate?: string;
  destination?: string;
  receiptReference?: string;
  bankReference?: string;
  voucherId?: number;
  reversalTransactionId?: string;
  reversalRefNum?: string;
  cashierId?: number;
  cashierReceiptId?: number;
  cashDisbursalTransactionIds?: number[];
  cashierReturnId?: number;
  fundingMovementId?: number;
  fundingTransactionId?: string;
  fundingRefNum?: string;
  fundingDate?: string;
  bankMovementId?: number;
  history?: {
    operationId: number;
    sessionId: number;
    readiness: string;
    reversalDate?: string;
    destination?: string;
    receiptReference?: string;
    voucherId?: number;
    bankMovementId?: number;
    note?: string;
  }[];
}
export interface DisbursalUndoPreview {
  loanId: number;
  lastTranche: boolean;
  transactionDate: string;
  earliestReversalDate?: string;
  available: boolean;
  canReverse: boolean;
  refinancing?: boolean;
  blockers: string[];
  recoveryRequired: boolean;
  manifestHash?: string;
  journals?: ReversalJournal[];
  financialReceiptAllocations?: {
    receiptId: number;
    nativeDisbursalTransactionId: number;
    amount: number;
    fundSourceAccountId: number;
    receiptReference: string;
    instrument: string;
    date: string;
  }[];
  unrecordedRecoveryAmount?: number;
  recoveryReceiptWarning?: string | null;
}

/** Operational funding metadata is server owned and never inferred from Approved status alone. */
export function canShowCommitteeReversal(approved: boolean, funding: CommitteeFunding | null): boolean {
  return (
    approved && funding?.available === true && !funding.manualReviewRequired && funding.readiness === 'READY_AT_CASHIER'
  );
}

@Injectable({ providedIn: 'root' })
export class DisbursalReversalService {
  constructor(private http: HttpClient) {}
  committeeFunding(loanId: number | string): Observable<CommitteeFunding> {
    return this.http.get<CommitteeFunding>(`/loans/${loanId}/committee-funding`, { params: { _: String(Date.now()) } });
  }
  undoPreview(
    loanId: number | string,
    lastTranche: boolean,
    transactionDate: string
  ): Observable<DisbursalUndoPreview> {
    return this.http.get<DisbursalUndoPreview>(`/loans/${loanId}/disbursal-undo-preview`, {
      params: { lastTranche: String(lastTranche), transactionDate, _: String(Date.now()) }
    });
  }
  reverseCommitteeFunding(loanId: number | string, body: object): Observable<any> {
    return this.http.post(`/loans/${loanId}`, body, { params: { command: 'reverseCommitteeFunding' } });
  }
}

/** Date inputs must be ISO even when the browser locale is not ISO-formatted. */
export function businessDateIso(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function reversalBlockerKey(namespace: string, code: string): string {
  const known = [
    'already.reversed',
    'cashier.funding.not.ready',
    'native.undo.required',
    'preparation.state.mismatch',
    'allocation.amount.invalid',
    'preparation.accounting.missing',
    'original.transaction.changed',
    'original.journal.changed',
    'legacy.preparation.manual.review.required',
    'accrued.interest.present',
    'allocation.trace.invalid',
    'schedule.state.changed',
    'funding.owner.missing',
    'cashier.custody.receipt.missing',
    'later.transaction.requires.review'
  ];
  const native = [
    'native.active.status.required',
    'legacy.committee.manual.review.required',
    'native.disbursal.required',
    'multiple.disbursed.tranches.required',
    'linked.transfer.requires.owner.review',
    'refinancing.operation.requires.review',
    'cash.return.required',
    'reversal.date.outside.allowed.range',
    'accounting.date.closed.or.before.native.boundary',
    'imported.journals.require.owner.review'
  ];
  if (code.startsWith('later.activity.transaction.')) {
    return 'disbursalUndo.blockers.later_activity_transaction';
  }
  if (native.includes(code)) {
    return `disbursalUndo.blockers.${code.replace(/\./g, '_')}`;
  }
  return known.includes(code) ? `committeeFunding.blockers.${code.replace(/\./g, '_')}` : `${namespace}.blocked`;
}

export function fundingReviewCsv(loans: any[]): string {
  const cell = (value: unknown) => {
    let text = String(value ?? '');
    if (/^[\s=+@-]/.test(text)) {
      text = `'${text}`;
    }
    return `"${text.replace(/"/g, '""')}"`;
  };
  return [
    [
      'loanId',
      'accountNo',
      'loanProductName',
      'nativeStatus',
      'committeeFundingReadiness'
    ],
    ...loans.map((loan) => [
      loan.id,
      loan.accountNo,
      loan.loanProductName,
      loan.status?.value,
      loan.committeeFundingReadiness
    ])

  ]
    .map((row) => row.map(cell).join(','))
    .join('\r\n');
}
export function downloadFundingReview(csv: string): void {
  const url = URL.createObjectURL(
    new Blob(
      [
        '\ufeff',
        csv
      ],
      { type: 'text/csv;charset=utf-8' }
    )
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = 'committee-funding-readiness.csv';
  link.click();
  URL.revokeObjectURL(url);
}
