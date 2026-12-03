import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { downloadPrintTemplate } from 'app/shared/print-documents/download-print-template';
import { LoanTransactionJournalEntriesComponent } from './loan-transaction-journal-entries.component';

jest.mock('app/shared/print-documents/download-print-template', () => ({
  downloadPrintTemplate: jest.fn().mockResolvedValue(undefined)
}));

describe('Loan transaction journal entries', () => {
  let fixture: ComponentFixture<LoanTransactionJournalEntriesComponent>;
  let http: HttpTestingController;

  const line = (overrides: Record<string, unknown>) => ({
    glAccountCode: '1101',
    glAccountName: 'Caja',
    entryType: { value: 'DEBIT' },
    amount: 500,
    referenceNumber: '2026-11-0001',
    transactionId: 'L22451',
    officeName: 'Central',
    transactionDate: [
      2026,
      11,
      30
    ],
    currency: { displaySymbol: '$' },
    ...overrides
  });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        LoanTransactionJournalEntriesComponent,
        TranslateModule.forRoot()
      ],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        provideRouter([])]
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(LoanTransactionJournalEntriesComponent);
    fixture.componentInstance.transactionId = 22451;
    fixture.detectChanges();
    (downloadPrintTemplate as jest.Mock).mockClear();
  });

  function expand(): void {
    fixture.nativeElement.querySelector('mat-expansion-panel-header').click();
    fixture.detectChanges();
  }

  it('loads L plus the loan transaction id when opened and shows each amount on one side', () => {
    expect(fixture.nativeElement.querySelector('button')).toBeNull();
    expand();
    const request = http.expectOne(
      (call) => call.url === '/journalentries' && call.params.get('transactionId') === 'L22451'
    );
    expect(request.request.params.get('transactionDetails')).toBe('true');
    request.flush({
      pageItems: [
        line({}),
        line({ glAccountCode: '1210', glAccountName: 'Cartera', entryType: { value: 'CREDIT' } })
      ]
    });
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('1101');
    expect(text).toContain('$ 500.00');
    expect(text).toContain('1210');
    const rows = fixture.nativeElement.querySelectorAll('tr.mat-mdc-row, tr.mat-row');
    expect(rows.length).toBe(2);
    expect(rows[0].textContent).toContain('$ 500.00');
    expect(rows[0].querySelectorAll('td')[3].textContent.trim()).toBe('');
    expect(rows[1].querySelectorAll('td')[2].textContent.trim()).toBe('');
    expect(rows[1].textContent).toContain('$ 500.00');
    expect(fixture.nativeElement.querySelector('button')).not.toBeNull();
  });

  it('shows an empty state and no print action when the transaction has no postings', () => {
    expand();
    http.expectOne((call) => call.params.get('transactionId') === 'L22451').flush({ pageItems: [] });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('labels.text.No data found');
    expect(fixture.nativeElement.querySelector('button')).toBeNull();
  });

  it('prints one document per journal number', async () => {
    expand();
    http
      .expectOne((call) => call.params.get('transactionId') === 'L22451')
      .flush({
        pageItems: [
          line({}),
          line({ referenceNumber: '2026-11-0002', glAccountCode: '4100', entryType: { value: 'CREDIT' }, amount: 20 })
        ]
      });
    fixture.detectChanges();
    fixture.nativeElement.querySelector('button').click();
    await fixture.whenStable();
    expect(downloadPrintTemplate).toHaveBeenCalledTimes(2);
    expect(downloadPrintTemplate).toHaveBeenNthCalledWith(
      1,
      'gl-partida',
      expect.objectContaining({ journal_number: '2026-11-0001', gl_transaction_id: 'L22451' }),
      'gl-partida-2026-11-0001'
    );
    expect(downloadPrintTemplate).toHaveBeenNthCalledWith(
      2,
      'gl-partida',
      expect.objectContaining({ journal_number: '2026-11-0002' }),
      'gl-partida-2026-11-0002'
    );
  });
});
