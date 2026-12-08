import { FormBuilder } from '@angular/forms';
import { of, throwError } from 'rxjs';
import { ExportTransactionsComponent } from './export-transactions.component';
import { ReportsService } from 'app/reports/reports.service';

describe('130.4.8 Table/PDF savings export', () => {
  let component: ExportTransactionsComponent;
  let reports: any;
  beforeEach(() => {
    URL.createObjectURL = jest.fn(() => 'blob:pdf');
    URL.revokeObjectURL = jest.fn();
    reports = {
      getTableRunReportPdfData: jest.fn(() =>
        of({ headers: { get: () => 'application/pdf' }, body: new ArrayBuffer(1) })
      )
    };
    component = new ExportTransactionsComponent(
      { bypassSecurityTrustResourceUrl: (url: string) => url } as any,
      reports,
      new FormBuilder(),
      {
        formatDate: (date: Date, format: string) => {
          expect(format).toBe('yyyy-MM-dd');
          return date.toISOString().slice(0, 10);
        }
      } as any,
      { parent: { parent: { data: of({ savingsAccountData: { id: 902, accountNo: '000000902' } }) } } } as any,
      { businessDate: new Date(2026, 11, 5) } as any
    );
    component.ngOnInit();
    component.transactionsReportForm.setValue({ fromDate: new Date('2026-12-04'), toDate: new Date('2026-12-05') });
  });
  it('uses accountNo and inclusive ISO date parameters with the Table report', () => {
    component.generate();
    expect(reports.getTableRunReportPdfData).toHaveBeenCalledWith('SavingsTransactionExport', {
      R_accountNo: '000000902',
      R_startDate: '2026-12-04',
      R_endDate: '2026-12-05'
    });
    expect(component.hideOutput).toBe(false);
    expect(component.generating).toBe(false);
  });
  it('blocks a reversed date range without a request', () => {
    component.transactionsReportForm.controls.toDate.setValue(new Date('2026-12-03'));
    component.generate();
    expect(component.transactionsReportForm.hasError('dateRange')).toBe(true);
    expect(reports.getTableRunReportPdfData).not.toHaveBeenCalled();
  });
  it('retains the form and allows retry after a server failure', () => {
    reports.getTableRunReportPdfData.mockReturnValueOnce(throwError(() => new Error('503')));
    component.generate();
    expect(component.exportError).toBe(true);
    expect(component.hideOutput).toBe(true);
    expect(component.generating).toBe(false);
    expect(component.transactionsReportForm.value.fromDate).toEqual(new Date('2026-12-04'));
    component.generate();
    expect(component.exportError).toBe(false);
    expect(component.hideOutput).toBe(false);
  });
  it('does not embed a non-PDF success response', () => {
    reports.getTableRunReportPdfData.mockReturnValueOnce(of({ headers: { get: () => 'application/json' } }));
    component.generate();
    expect(component.exportError).toBe(true);
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });
  it('revokes previous PDF URLs on regenerate and destroy', () => {
    component.generate();
    component.generate();
    component.ngOnDestroy();
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2);
  });
  it('requests exportPDF without a hardcoded tenant or Pentaho parameter', () => {
    const http: any = { get: jest.fn(() => of({})) };
    new ReportsService(http).getTableRunReportPdfData('SavingsTransactionExport', { R_accountNo: '000000902' });
    const options = http.get.mock.calls[0][1];
    expect(options.params.get('exportPDF')).toBe('true');
    expect(options.params.has('tenantIdentifier')).toBe(false);
    expect(options.params.has('output-type')).toBe(false);
    expect(options.responseType).toBe('arraybuffer');
  });
});
