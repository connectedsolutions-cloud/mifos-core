export const TEMPLATE_IDS = [
  'savings-contract',
  'fixed-deposit-certificate',
  'preferred-share-certificate',
  'gl-partida'
] as const;
export type PrintTemplateId = (typeof TEMPLATE_IDS)[number];
export type PrintValues = Record<string, string | Record<string, string>[]>;
export interface PrintBlock {
  type: string;
  text?: string;
  headers?: string[];
  rows?: string[][];
  source?: string;
  columns?: string[];
}
export interface PrintTemplate {
  id: PrintTemplateId;
  version: string;
  landscape: boolean;
  pages: PrintBlock[][];
}

export function templateFields(template: PrintTemplate): string[] {
  return [...new Set([...JSON.stringify(template).matchAll(/{{([a-z_]+)}}/g)].map((match) => match[1]))];
}
export function fillPrintText(text: string, values: PrintValues): string {
  return text
    .replace(/{{([a-z_]+)}}/g, (_, key: string) => {
      if (values[key] == null || Array.isArray(values[key])) {
        throw new Error(`Missing print field: ${key}`);
      }
      return String(values[key]);
    })
    .replace(/\s+/g, ' ')
    .trim();
}
export function numberWords(value: number): string {
  if (!Number.isSafeInteger(value) || value < 0 || value >= 1_000_000_000) {
    throw new Error('Number outside document range');
  }
  const small = [
    'CERO',
    'UNO',
    'DOS',
    'TRES',
    'CUATRO',
    'CINCO',
    'SEIS',
    'SIETE',
    'OCHO',
    'NUEVE',
    'DIEZ',
    'ONCE',
    'DOCE',
    'TRECE',
    'CATORCE',
    'QUINCE',
    'DIECISÉIS',
    'DIECISIETE',
    'DIECIOCHO',
    'DIECINUEVE',
    'VEINTE',
    'VEINTIUNO',
    'VEINTIDÓS',
    'VEINTITRÉS',
    'VEINTICUATRO',
    'VEINTICINCO',
    'VEINTISÉIS',
    'VEINTISIETE',
    'VEINTIOCHO',
    'VEINTINUEVE'
  ];
  if (value < 30) {
    return small[value];
  }
  if (value < 100) {
    return [
        '',
        '',
        '',
        'TREINTA',
        'CUARENTA',
        'CINCUENTA',
        'SESENTA',
        'SETENTA',
        'OCHENTA',
        'NOVENTA'
      ][Math.floor(value / 10)] + (value % 10 ? ' Y ' + small[value % 10] : '');
  }
  if (value === 100) {
    return 'CIEN';
  }
  if (value < 1000) {
    return [
        '',
        'CIENTO',
        'DOSCIENTOS',
        'TRESCIENTOS',
        'CUATROCIENTOS',
        'QUINIENTOS',
        'SEISCIENTOS',
        'SETECIENTOS',
        'OCHOCIENTOS',
        'NOVECIENTOS'
      ][Math.floor(value / 100)] + (value % 100 ? ' ' + numberWords(value % 100) : '');
  }
  if (value < 1_000_000) {
    return (
      (value < 2000 ? 'MIL' : apocopate(numberWords(Math.floor(value / 1000))) + ' MIL') +
      (value % 1000 ? ' ' + numberWords(value % 1000) : '')
    );
  }
  return (
    (value < 2_000_000 ? 'UN MILLÓN' : apocopate(numberWords(Math.floor(value / 1_000_000))) + ' MILLONES') +
    (value % 1_000_000 ? ' ' + numberWords(value % 1_000_000) : '')
  );
}
function apocopate(text: string): string {
  return text.replace(/VEINTIUNO$/, 'VEINTIÚN').replace(/UNO$/, 'UN');
}
export function amountWords(value: number): string {
  const cents = Math.round(value * 100);
  return `${apocopate(numberWords(Math.floor(cents / 100)))} ${String(cents % 100).padStart(2, '0')}/100 DÓLARES DE LOS ESTADOS UNIDOS DE AMÉRICA`;
}
export function dateParts(value: unknown): [number, number, number] | null {
  if (Array.isArray(value) && value.length >= 3) {
    return [
      Number(value[0]),
      Number(value[1]),
      Number(value[2])];
  }
  const match = String(value ?? '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? [
        Number(match[1]),
        Number(match[2]),
        Number(match[3])] : null;
}
export function dateWords(value: unknown): string {
  const date = dateParts(value);
  if (!date) {
    return '';
  }
  return `${numberWords(date[2])} DE ${[
      'ENERO',
      'FEBRERO',
      'MARZO',
      'ABRIL',
      'MAYO',
      'JUNIO',
      'JULIO',
      'AGOSTO',
      'SEPTIEMBRE',
      'OCTUBRE',
      'NOVIEMBRE',
      'DICIEMBRE'
    ][date[1] - 1]} DE ${numberWords(date[0])}`;
}
export function shortDate(value: unknown): string {
  const date = dateParts(value);
  return date ? `${String(date[2]).padStart(2, '0')}/${String(date[1]).padStart(2, '0')}/${date[0]}` : '';
}
export function ageOn(birth: unknown, reference: unknown): string {
  const b = dateParts(birth);
  const r = dateParts(reference);
  if (!b || !r) {
    return '';
  }
  const age = r[0] - b[0] - (r[1] < b[1] || (r[1] === b[1] && r[2] < b[2]) ? 1 : 0);
  return age >= 0 && age < 130 ? String(age) : '';
}
export function validateBeneficiaries(rows: Record<string, string>[]): void {
  if (rows.length && Math.abs(rows.reduce((sum, row) => sum + Number(row['percentage']), 0) - 100) > 0.001) {
    throw new Error('Beneficiary percentages must total 100');
  }
  if (rows.some((row) => !Number.isFinite(Number(row['percentage'])) || Number(row['percentage']) <= 0)) {
    throw new Error('Invalid beneficiary percentage');
  }
}
