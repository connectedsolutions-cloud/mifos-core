import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { DecimalPipe } from '@angular/common';
import { of } from 'rxjs';
import { RecoveryReceiptsService } from 'app/loans/recovery-receipts/recovery-receipts.service';
import { DisbursalReversalService } from 'app/loans/disbursal-reversal.service';
import { LoansService } from 'app/loans/loans.service';
import { SettingsService } from 'app/settings/settings.service';
import { LoanHistoryTabComponent } from './loan-history-tab.component';

describe('Loan history tab', () => {
  let fixture: ComponentFixture<LoanHistoryTabComponent>;

  beforeEach(async () => {
    const route = {
      parent: {
        paramMap: of(convertToParamMap({ loanId: '9' })),
        data: of({
          loanDetailsData: {
            status: {},
            timeline: { submittedOnDate: [
                2024,
                3,
                1
              ] },
            transactions: [
              { id: 12, type: { id: 2, value: 'Repayment' }, date: [
                  2024,
                  4,
                  15
                ], amount: 210, principalPortion: 160, interestPortion: 38, penaltyChargesPortion: 12 },
              { id: 13, type: { id: 2, value: 'Repayment' }, date: [
                  2024,
                  5,
                  20
                ], amount: 210, manuallyReversed: true },
              { id: 11, type: { id: 10, value: 'Accrual' }, date: [
                  2024,
                  4,
                  1
                ], amount: 40 }
            ],
            repaymentSchedule: {
              periods: [
                { period: 1, dueDate: [
                    2024,
                    4,
                    15
                  ], totalOriginalDueForPeriod: 210, totalOutstandingForPeriod: 0, complete: true },
                { period: 2, dueDate: [
                    2024,
                    8,
                    15
                  ], totalOriginalDueForPeriod: 210, totalOutstandingForPeriod: 80 }
              ]
            }
          }
        })
      }
    };
    await TestBed.configureTestingModule({
      imports: [
        LoanHistoryTabComponent,
        TranslateModule.forRoot(),
        NoopAnimationsModule
      ],
      providers: [
        provideRouter([]),
        DecimalPipe,
        { provide: RecoveryReceiptsService, useValue: { list: () => of([]), receiptRecorded: of() } },
        { provide: DisbursalReversalService, useValue: { committeeFunding: () => of(null) } },
        { provide: ActivatedRoute, useValue: route },
        {
          provide: LoansService,
          useValue: {
            getDelinquencyTags: () =>
              of([{ id: 7, delinquencyRange: { classification: 'A2' }, addedOnDate: [
                    2024,
                    5,
                    2
                  ] }]),
            getDelinquencyActions: () => of([]),
            getAccountStatusHistory: () => of([]),
            getLoanFreezeHistory: () => of([]),
            getLoanBalloons: () => of({ operations: [] }),
            loanRescheduleRequests: () => of([]),
            getLoanTransactions: () => of([])
          }
        },
        {
          provide: SettingsService,
          useValue: { decimals: '2', dateFormat: 'dd MMMM yyyy', language: { code: 'es-MX' } }
        }
      ]
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('es-MX', {
      labels: {
        inputs: {
          'Loan history entered category': 'Entra en categoría {{category}}',
          'Loan history reversed': 'anulado',
          'Loan history current schedule': 'Calendario vigente',
          'Loan history next installment': 'Próxima cuota',
          'Loan history open schedule': 'Abrir calendario',
          'Loan history outside': 'Fuera de este historial',
          'Loan history excluded accruals': 'Devengos',
          'Loan history excluded installments': 'Una fila por cuota',
          'Loan history excluded drafts': 'Borradores de balloon',
          'Loan history excluded journals': 'Líneas del diario',
          'Loan history submitted': 'Enviado',
          'Loan history scheduled repayment': 'Cuota programada {{installment}}',
          'Loan history installment remaining': 'Pendiente',
          'Loan history installment paid': 'Pagada',
          'Loan history voided pill': 'Anulado',
          'Loan history today': 'Hoy',
          'Loan history nothing scheduled': 'Nada programado después de hoy',
          Principal: 'Capital',
          Interest: 'Interés',
          Fees: 'Comisiones',
          Penalties: 'Mora'
        },
        catalogs: { Repayment: 'Pago' }
      }
    });
    translate.use('es-MX');
    fixture = TestBed.createComponent(LoanHistoryTabComponent);
    fixture.detectChanges();
  });

  it('shows the expediente list without accruals and expands the selected repayment', () => {
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Pago');
    expect(text).toContain('Entra en categoría A2');
    expect(text).toContain('Anulado');
    expect(text).toContain('Hoy');
    expect(text).toContain('Capital');
    expect(text).toContain('Calendario vigente');
    expect(text).toContain('Devengos');
    expect(text).toContain('Cuota programada 1');
    expect(text).toContain('Pagada');
    expect(text).toContain('Pendiente');
    expect(text).not.toContain('Accrual');
  });
  it('shows exact native cash payouts covered by committee accounting', () => {
    fixture.componentInstance.committeeFunding = {
      available: true,
      sessionId: 19,
      readiness: 'READY_AT_CASHIER',
      cashDisbursalTransactionIds: [
        23006,
        23007
      ]
    } as any;
    fixture.detectChanges();
    const text = fixture.nativeElement.querySelector('.committee-funding-history').textContent;
    expect(text).toContain('#23006');
    expect(text).toContain('#23007');
  });
});
