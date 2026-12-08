import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { Observable } from 'rxjs';

export interface PaymentDefault {
  operation: string;
  paymentTypeId: number;
  name: string;
  isCashPayment: boolean;
  inherited: boolean;
}
export interface PaymentMethod {
  id: number;
  name: string;
  isCashPayment: boolean;
}
@Injectable({ providedIn: 'root' })
export class PaymentDefaultsService {
  constructor(private http: HttpClient) {}
  read(productId?: number, accountId?: number): Observable<PaymentDefault[]> {
    let params = new HttpParams();
    if (productId) params = params.set('productId', productId);
    else if (accountId) params = params.set('accountId', accountId);
    return this.http.get<PaymentDefault[]>('/paymenttypedefaults', { params });
  }
  activationFunding(accountId: number): Observable<{ activationOperation: string }> {
    return this.http.get<{ activationOperation: string }>('/cashier-session-options', {
      params: { accountId, operation: 'DEPOSIT' }
    });
  }
  methods(): Observable<PaymentMethod[]> {
    return this.http.get<PaymentMethod[]>('/paymenttypedefaults/methods');
  }
  save(operation: string, paymentTypeId: number | null, productId?: number): Observable<PaymentDefault[]> {
    const params = productId ? new HttpParams().set('productId', productId) : new HttpParams();
    return this.http.put<PaymentDefault[]>('/paymenttypedefaults', { operation, paymentTypeId }, { params });
  }
  accountContext(route: ActivatedRoute): number | undefined {
    for (const node of route.pathFromRoot) {
      for (const key of [
        'savingsAccountId',
        'savingAccountId',
        'fixedDepositAccountId',
        'recurringDepositAccountId'
      ]) {
        if (node.snapshot.params[key]) return Number(node.snapshot.params[key]);
      }
    }
    return undefined;
  }
}
