import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { TestBed } from '@angular/core/testing';
import { readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { VisualReportResult } from '../visual-report-result';
import { visualReportCsv } from '../visual-report-csv';
import { buildActiveLoanMetricPdf, visualReportPaper } from '../visual-report-pdf';
import { ActiveLoanMetricsReportComponent } from './active-loan-metrics-report.component';
import { ACTIVE_LOAN_METRICS, buildActiveLoanMetricDocument } from './active-loan-metrics.model';
function sample(unavailable = false): VisualReportResult {
  const columns = [
    'Orden',
    'Tipo Fila',
    'No Préstamo',
    'Nombre',
    'Sucursal',
    'Línea Crédito',
    'Cantidad Préstamos',
    'Préstamos con Métricas Disponibles',
    'Préstamos sin Métricas Disponibles',
    'Fecha Corte',
    'Período',
    ...ACTIVE_LOAN_METRICS,
    'Seguro Futuro',
    'Interés Vencido',
    'Capital Pagado Mes'
  ];
  const values = [
    20,
    80,
    5,
    2,
    10,
    3,
    1,
    2
  ];
  const row = (order: number, type: string) =>
    columns.map((key) => {
      const index = ACTIVE_LOAN_METRICS.indexOf(key as any);
      if (index >= 0) return unavailable ? null : values[index];
      const record: Record<string, unknown> = {
        Orden: order,
        'Tipo Fila': type,
        'No Préstamo': '00001',
        Nombre: 'Préstamo nativo de prueba',
        Sucursal: 'Sucursal de prueba',
        'Línea Crédito': 'Producto de prueba',
        'Cantidad Préstamos': 1,
        'Préstamos con Métricas Disponibles': unavailable ? 0 : 1,
        'Préstamos sin Métricas Disponibles': unavailable ? 1 : 0,
        'Fecha Corte': [
          2026,
          11,
          3
        ],
        Período: '2026-11',
        'Seguro Futuro': unavailable ? null : 4,
        'Interés Vencido': 999,
        'Capital Pagado Mes': 0
      };
      return record[key];
    });
  return { columnHeaders: columns.map((columnName) => ({ columnName })), data: [
      { row: row(1, 'LOAN') },
      { row: row(2, 'GRAND_TOTAL') }] };
}
describe('Active native loan metrics preview and print', () => {
  it('renders exactly eight metrics, separate future insurance, and collapsed reference details', async () => {
    await TestBed.configureTestingModule({ imports: [
        ActiveLoanMetricsReportComponent,
        TranslateModule.forRoot()
      ] }).compileComponents();
    const translator = TestBed.inject(TranslateService);
    translator.setTranslation('es', {
      activeLoanReporting: {
        'Capital Pagado': 'Capital Pagado',
        'Saldo Capital': 'Saldo Capital',
        'Interés Pagado': 'Interés Pagado',
        'Interés Devengado Pendiente': 'Interés Devengado Pendiente',
        'Capital Vencido': 'Capital Vencido',
        Mora: 'Mora',
        'Seguro Pagado': 'Seguro Pagado',
        'Seguro Adeudado': 'Seguro Adeudado',
        future: 'Seguro Futuro',
        outside: 'Fuera de las ocho métricas',
        reference: 'Detalles de referencia · Fuera de las ocho métricas'
      }
    });
    translator.use('es');
    const fixture = TestBed.createComponent(ActiveLoanMetricsReportComponent);
    fixture.componentRef.setInput('result', sample());
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelectorAll('.metric-table thead tr:last-child th')).toHaveLength(10);
    for (const metric of ACTIVE_LOAN_METRICS) expect(element.textContent).toContain(metric);
    expect(element.querySelector('details')?.open).toBe(false);
    expect(element.textContent).toContain('Seguro Futuro');
    expect(element.querySelector('.metric-table tbody tr')?.textContent).toContain('80.00');
    expect(element.querySelector('.metric-table tbody tr')?.textContent).not.toContain('999');
    const english = JSON.parse(readFileSync(join(process.cwd(), 'src/assets/translations/en-US.json'), 'utf8'));
    translator.setTranslation('en', english);
    translator.use('en');
    fixture.detectChanges();
    expect(element.textContent).toContain('Paid Principal');
    expect(element.textContent).toContain('Insurance Owed');
    expect(element.textContent).toContain('Future Insurance');
    translator.use('es');
    fixture.detectChanges();
    // A long native portfolio repeats headings and never cuts a loan row bitmap.
    const printable = element.cloneNode(true) as HTMLElement;
    const tbody = printable.querySelector('tbody')!;
    for (let i = 0; i < 140; i++) tbody.appendChild(tbody.rows[0].cloneNode(true));
    const pdf = buildActiveLoanMetricPdf(printable, 'Balance Cartera de Préstamos');
    expect(pdf.getNumberOfPages()).toBeGreaterThan(1);
    if (process.env.ACTIVE_LOAN_REPORT_PREVIEW) {
      writeFileSync('/private/tmp/active-loan-download.pdf', Buffer.from(pdf.output('arraybuffer')));
    }
    if (process.env.ACTIVE_LOAN_REPORT_PREVIEW) {
      const scss = readFileSync(join(__dirname, 'active-loan-metrics-report.component.scss'), 'utf8').replace(
        ':host',
        'body'
      );
      writeFileSync(
        process.env.ACTIVE_LOAN_REPORT_PREVIEW,
        '<!doctype html><meta charset="utf-8"><style>' + scss + '</style>' + element.innerHTML
      );
    }
  });
  it('keeps unrelated reference differences outside metric validation', () => {
    const result = sample();
    result.data[0].row[result.columnHeaders.findIndex((c) => c.columnName === 'Interés Vencido')] =
      'untracked-reference';
    const document = buildActiveLoanMetricDocument(result);
    expect(document.rows[0].amounts).toEqual([
      20,
      80,
      5,
      2,
      10,
      3,
      1,
      2
    ]);
    expect(document.rows[0].futureInsurance).toBe(4);
  });
  it('shows incomplete dates without inventing zero balances', () => {
    const document = buildActiveLoanMetricDocument(sample(true));
    expect(document.unavailable).toBe(1);
    expect(document.rows[1].amounts).toEqual(Array(8).fill(null));
  });
  it('rejects partial totals and actual metric total drift', () => {
    const result = sample();
    result.data[1].row[result.columnHeaders.findIndex((c) => c.columnName === 'Mora')] = 4;
    expect(() => buildActiveLoanMetricDocument(result)).toThrow('No cuadra el total de Mora');
    const unavailable = sample(true);
    unavailable.data[1].row[unavailable.columnHeaders.findIndex((c) => c.columnName === 'Mora')] = 0;
    expect(() => buildActiveLoanMetricDocument(unavailable)).toThrow('Un total incompleto');
  });
  it('exports future insurance explicitly and keeps both report print formats landscape', () => {
    expect(visualReportCsv(sample())).toContain('Seguro Futuro');
    for (const key of [
      'VisualLoanPortfolio',
      'VisualLoanArrears'
    ]) expect(visualReportPaper(key).orientation).toBe('landscape');
    const css = readFileSync(join(__dirname, 'active-loan-metrics-report.component.scss'), 'utf8');
    expect(css).toContain('size: letter landscape');
    expect(css).toContain('table-header-group');
    expect(css).toContain('break-inside: avoid');
  });
  it('requires the new eight-metric backend contract instead of trusting old reference fields', () => {
    const result = sample();
    result.columnHeaders = result.columnHeaders.filter((c) => c.columnName !== 'Seguro Adeudado');
    expect(() => buildActiveLoanMetricDocument(result)).toThrow('Falta actualizar el contrato');
  });
});
