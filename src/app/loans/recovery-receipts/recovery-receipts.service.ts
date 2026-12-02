import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, Subject, tap } from 'rxjs';

export type RecoveryInstrument = 'CASH' | 'CHEQUE' | 'BANK_TRANSFER';
export interface LoanRecoveryReceipt {
  id: number;
  source?: string;
  loanId: number;
  date: string;
  amount: number;
  currencyCode: string;
  instrument: RecoveryInstrument;
  status: string;
  reference: string;
  note?: string;
  cashierId?: number;
  bankAccountId?: number;
  bankReference?: string;
  bankMovementId?: number;
  cashierTransactionId?: number;
  nativeDisbursalTransactionId?: number;
  consumedAmount?: number;
  unconsumedAmount?: number;
  consumedAt?: string;
  eligible?: boolean;
  blockers?: string[];
  transactionId?: string;
  voucherId?: number;
  refNum?: string;
}
export interface RecoveryReceiptCommand {
  transactionDate: string;
  dateFormat: 'yyyy-MM-dd';
  locale: 'en';
  amount: number;
  instrument: RecoveryInstrument;
  cashierId?: number;
  bankAccountId?: number;
  reference: string;
  note: string;
  externalId: string;
  custodyConfirmed: boolean;
}
export function selectableRecoveryProof(
  receipt: LoanRecoveryReceipt | null,
  loanId: number | string,
  date: string
): boolean {
  return (
    !!receipt &&
    receipt.source === 'LOAN_RECOVERY_RECEIPT' &&
    receipt.eligible === true &&
    String(receipt.loanId) === String(loanId) &&
    receipt.date <= date &&
    receipt.status !== 'PENDING_CLEARANCE'
  );
}
export function filterRecoveryProofs(receipts: LoanRecoveryReceipt[], query: string): LoanRecoveryReceipt[] {
  const search = String(query || '')
    .trim()
    .toLowerCase();
  return receipts.filter((r) =>
    `${r.id} ${r.reference} ${r.date} ${r.amount} ${r.instrument} ${r.status}`.toLowerCase().includes(search)
  );
}

@Injectable({ providedIn: 'root' })
export class RecoveryReceiptsService {
  private readonly recorded = new Subject<number | string>();
  readonly receiptRecorded = this.recorded.asObservable();
  constructor(private http: HttpClient) {}
  list(loanId: number | string): Observable<LoanRecoveryReceipt[]> {
    return this.http.get<LoanRecoveryReceipt[]>(`/loans/${loanId}/recovery-receipts`, {
      params: { _: String(Date.now()) }
    });
  }
  proofs(loanId: number | string, date: string, lastTranche = false): Observable<LoanRecoveryReceipt[]> {
    return this.http.get<LoanRecoveryReceipt[]>(`/loans/${loanId}/recovery-proof-transactions`, {
      params: { transactionDate: date, lastTranche: String(lastTranche), _: String(Date.now()) }
    });
  }
  record(loanId: number | string, command: RecoveryReceiptCommand): Observable<any> {
    return this.http.post(`/loans/${loanId}/recovery-receipts`, command).pipe(tap(() => this.recorded.next(loanId)));
  }
  loan(loanId: number | string): Observable<any> {
    return this.http.get(`/loans/${loanId}`, { params: { _: String(Date.now()) } });
  }
}
