import { VisualReportResult, resultsetToRecords } from '../visual-report-result';

export const ACTIVE_LOAN_METRICS = [
  'Capital Pagado',
  'Saldo Capital',
  'Interés Pagado',
  'Interés Devengado Pendiente',
  'Capital Vencido',
  'Mora',
  'Seguro Pagado',
  'Seguro Adeudado'
] as const;
export const FUTURE_INSURANCE = 'Seguro Futuro';
export interface ActiveLoanMetricRow {
  type: string;
  label: string;
  scope: string;
  count: number;
  unavailable: number;
  amounts: (number | null)[];
  futureInsurance: number | null;
  references: string[];
}
export interface ActiveLoanMetricDocument {
  cutoff: string;
  period: string;
  rows: ActiveLoanMetricRow[];
  unavailable: number;
  count: number;
  referenceColumns: string[];
}
const REFERENCE_COLUMNS = [
  'Monto Desembolsado',
  'Capital Pagado Mes',
  'Interés Pagado Mes',
  'Interés Vencido',
  'Cartera Afectada',
  'Cartera Vigente',
  'Cartera Vencida',
  'Porcentaje Cartera %',
  'Porcentaje Vencido %',
  'Fecha Otorgamiento',
  'Fecha Vencimiento'
];
const LABELS: Record<string, string> = {
  TOTAL_LINEA: 'Total Línea',
  TOTAL_SUCURSAL: 'Total Sucursal',
  TOTAL_PLAZO: 'Total Plazo',
  TOTAL_GENERAL: 'Total General',
  CREDIT_LINE_TOTAL: 'Total Línea',
  BRANCH_TOTAL: 'Total Sucursal',
  GRAND_TOTAL: 'Total General'
};
function numeric(value: unknown, label: string): number {
  const number = value == null || value === '' ? NaN : Number(value);
  if (!Number.isFinite(number)) throw new Error(`El valor de ${label} no es válido.`);
  return number;
}
function date(value: unknown): string {
  const text = Array.isArray(value)
    ? `${value[0]}-${String(value[1]).padStart(2, '0')}-${String(value[2]).padStart(2, '0')}`
    : String(value ?? '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || Number.isNaN(Date.parse(text + 'T00:00:00Z')))
    throw new Error('Fecha de corte no válida.');
  return text;
}
export function buildActiveLoanMetricDocument(result: VisualReportResult): ActiveLoanMetricDocument {
  const columns = new Set((result?.columnHeaders ?? []).map((c) => c.columnName));
  const required = [
    ...ACTIVE_LOAN_METRICS,
    FUTURE_INSURANCE,
    'Orden',
    'Tipo Fila',
    'Fecha Corte',
    'Período',
    'Cantidad Préstamos',
    'Préstamos con Métricas Disponibles',
    'Préstamos sin Métricas Disponibles'
  ];
  const missing = required.filter((c) => !columns.has(c));
  if (missing.length) throw new Error(`Falta actualizar el contrato del reporte: ${missing.join(', ')}.`);
  const records = resultsetToRecords(result);
  if (!records.length) throw new Error('No hay préstamos activos para los filtros seleccionados.');
  const referenceColumns = REFERENCE_COLUMNS.filter((c) => columns.has(c));
  const rows: ActiveLoanMetricRow[] = [];
  let previous = 0;
  let cutoff = '';
  let period = '';
  for (const record of records) {
    const sequence = numeric(record['Orden'], 'Orden');
    if (!Number.isInteger(sequence) || sequence <= previous) throw new Error('Orden del reporte no válido.');
    previous = sequence;
    const currentDate = date(record['Fecha Corte']);
    const currentPeriod = String(record['Período']);
    if (
      (cutoff && cutoff !== currentDate) ||
      (period && period !== currentPeriod) ||
      !/^\d{4}-\d{2}$/.test(currentPeriod)
    )
      throw new Error('Fechas de reporte inconsistentes.');
    cutoff = currentDate;
    period = currentPeriod;
    const type = String(record['Tipo Fila']);
    if (![
        'LOAN',
        'CLASIFICACION',
        ...Object.keys(LABELS)].includes(type)) throw new Error('Tipo de fila no válido.');
    const count = numeric(record['Cantidad Préstamos'], 'Cantidad Préstamos');
    const available = numeric(record['Préstamos con Métricas Disponibles'], 'Préstamos con Métricas Disponibles');
    const unavailable = numeric(record['Préstamos sin Métricas Disponibles'], 'Préstamos sin Métricas Disponibles');
    if (![
        count,
        available,
        unavailable
      ].every(
        (n) => Number.isInteger(n) && n >= 0
      ) || count !== available + unavailable) throw new Error('Cobertura de métricas no válida.');
    const amount = (key: string): number | null => {
      if (unavailable > 0) {
        if (record[key] != null) throw new Error('Un total incompleto no puede presentarse como saldo completo.');
        return null;
      }
      return numeric(record[key], key);
    };
    rows.push({
      type,
      count,
      unavailable,
      label:
        type === 'LOAN'
          ? `${record['No Préstamo'] ?? ''} · ${record['Nombre'] ?? ''}`
          : (LABELS[type] ?? String(record['CLSF'] ?? '')),
      scope: [
        record['Tipo Plazo'],
        record['Sucursal'],
        record['Línea Crédito']
      ]
        .filter(Boolean)
        .join(' · '),
      amounts: ACTIVE_LOAN_METRICS.map(amount),
      futureInsurance: amount(FUTURE_INSURANCE),
      // Reference fields never participate in metric validation or totals.
      references: referenceColumns.map((key) =>
        record[key] == null ? '—' : Array.isArray(record[key]) ? date(record[key]) : String(record[key])
      )
    });
  }
  const totals = rows.filter((r) => [
      'TOTAL_GENERAL',
      'GRAND_TOTAL'
    ].includes(r.type));
  if (totals.length !== 1 || totals[0] !== rows[rows.length - 1])
    throw new Error('Falta el total general del reporte.');
  const total = totals[0];
  const detail = rows.filter((r) => r.type === 'LOAN' || r.type === 'CLASIFICACION');
  if (
    detail.reduce((n, r) => n + r.count, 0) !== total.count ||
    detail.reduce((n, r) => n + r.unavailable, 0) !== total.unavailable
  )
    throw new Error('La cobertura no cuadra con el total general.');
  if (!total.unavailable) {
    for (let i = 0; i < ACTIVE_LOAN_METRICS.length; i++) {
      if (Math.abs(detail.reduce((n, r) => n + (r.amounts[i] as number), 0) - (total.amounts[i] as number)) > 0.02)
        throw new Error(`No cuadra el total de ${ACTIVE_LOAN_METRICS[i]}.`);
    }
  }
  return { cutoff, period, rows, unavailable: total.unavailable, count: total.count, referenceColumns };
}
