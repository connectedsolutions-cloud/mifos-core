export const SLIP_NATIVE_WIDTH = 3400;
export const SLIP_SCALE = (7.5 * 96) / SLIP_NATIVE_WIDTH;
const DETAIL_ORIGIN = 716;

export interface SlipField {
  key: string;
  x: number;
  y: number;
  width: number;
  height: number;
  label?: string;
  value?: string;
  when?: 'note' | 'personRole' | 'extraPerson' | 'certificationPerson';
}

export interface SlipVisibility {
  note: string;
  personRoleLabel: string | null;
  showExtraPerson: boolean;
  showCertificationPerson: boolean;
}

export const RECEIPT_FIELDS: SlipField[] = [
  { key: 'id_sucursal_t', x: 128, y: 544, width: 727, height: 56, label: 'Efectuado en Sucursal:' },
  { key: 'id_sucursal', x: 869, y: 544, width: 594, height: 60, value: 'officeName' },
  { key: 't_13', x: 2295, y: 460, width: 512, height: 60, label: 'No. Comprobante:' },
  { key: 'numero_comprobante', x: 2834, y: 460, width: 421, height: 64, value: 'receiptNumber' },
  { key: 't_11', x: 2400, y: 544, width: 407, height: 60, label: 'id.:' },
  { key: 'id_aho_movimiento', x: 2830, y: 544, width: 425, height: 68, value: 'transactionId' },
  { key: 't_4', x: 128, y: 624, width: 251, height: 56, label: 'Fecha:' },
  { key: 'id_cierre_diario', x: 402, y: 624, width: 457, height: 64, value: 'transactionDate' },
  { key: 't_1', x: 1467, y: 624, width: 407, height: 56, label: 'No. Cuenta:' },
  { key: 'compute_5', x: 1888, y: 624, width: 398, height: 60, value: 'accountNo' },
  { key: 'id_usuario', x: 2958, y: 624, width: 297, height: 72, value: 'submittedByUsername' },
  { key: 'id_transaccion_t', x: 137, y: 80 + DETAIL_ORIGIN, width: 535, height: 64, label: 'Transacción:' },
  { key: 'cod_transaccion', x: 690, y: 80 + DETAIL_ORIGIN, width: 1554, height: 64, value: 'transactionLabel' },
  { key: 'id_sucursal_cuenta_t', x: 137, y: 152 + DETAIL_ORIGIN, width: 535, height: 64, label: 'Sucursal Cuenta:' },
  { key: 'id_sucursal_cuenta', x: 686, y: 152 + DETAIL_ORIGIN, width: 832, height: 64, value: 'officeName' },
  { key: 't_2', x: 137, y: 224 + DETAIL_ORIGIN, width: 535, height: 56, label: 'Línea Ahorro:' },
  { key: 'compute_4', x: 690, y: 224 + DETAIL_ORIGIN, width: 1554, height: 60, value: 'productName' },
  { key: 't_3', x: 137, y: 292 + DETAIL_ORIGIN, width: 535, height: 60, label: 'Nombre:' },
  { key: 'compute_3', x: 690, y: 292 + DETAIL_ORIGIN, width: 1554, height: 60, value: 'holderName' },
  { key: 'monto_t', x: 137, y: 360 + DETAIL_ORIGIN, width: 535, height: 64, label: 'Monto:' },
  { key: 'monto', x: 686, y: 360 + DETAIL_ORIGIN, width: 599, height: 64, value: 'amount' },
  { key: 'id_tipo_pago', x: 1358, y: 360 + DETAIL_ORIGIN, width: 919, height: 68, value: 'paymentTypeName' },
  { key: 't_5', x: 137, y: 432 + DETAIL_ORIGIN, width: 535, height: 64, label: 'Son:' },
  { key: 'compute_6', x: 690, y: 432 + DETAIL_ORIGIN, width: 1554, height: 144, value: 'amountInWords' },
  { key: 't_12', x: 1230, y: 512 + DETAIL_ORIGIN, width: 535, height: 60, label: 'Saldo Final:' },
  { key: 'saldo_final', x: 1783, y: 512 + DETAIL_ORIGIN, width: 462, height: 60, value: 'finalBalance' },
  { key: 't_9', x: 142, y: 584 + DETAIL_ORIGIN, width: 535, height: 60, label: 'Saldo Anterior:' },
  { key: 'saldo_anterior', x: 709, y: 584 + DETAIL_ORIGIN, width: 462, height: 60, value: 'previousBalance' },
  {
    key: 't_8',
    x: 137,
    y: 656 + DETAIL_ORIGIN,
    width: 535,
    height: 120,
    label: 'Persona que realiza:',
    when: 'personRole'
  },
  {
    key: 'persona_realiza',
    x: 686,
    y: 656 + DETAIL_ORIGIN,
    width: 736,
    height: 64,
    value: 'personRoleLabel',
    when: 'personRole'
  },
  {
    key: 'compute_8',
    x: 690,
    y: 732 + DETAIL_ORIGIN,
    width: 1541,
    height: 56,
    value: 'withdrawnByLine',
    when: 'extraPerson'
  },
  { key: 't_6', x: 137, y: 808 + DETAIL_ORIGIN, width: 535, height: 60, label: 'No. Documento' },
  { key: 'compute_7', x: 690, y: 808 + DETAIL_ORIGIN, width: 640, height: 56, value: 'checkNumber' },
  { key: 't_10', x: 137, y: 888 + DETAIL_ORIGIN, width: 535, height: 60, label: 'Concepto:', when: 'note' },
  { key: 'concepto', x: 690, y: 888 + DETAIL_ORIGIN, width: 1554, height: 116, value: 'note', when: 'note' },
  { key: 't_14', x: 1769, y: 4 + DETAIL_ORIGIN, width: 453, height: 64, label: 'Certificación:' },
  { key: 'aho_movimientos_certificacion', x: 2235, y: DETAIL_ORIGIN, width: 1120, height: 64, value: 'generatedAt' }
];

export const CERTIFICATION_FIELDS: SlipField[] = [
  { key: 'id_sucursal', x: 32, y: 4, width: 549, height: 52, value: 'officeName' },
  { key: 'compute_2', x: 594, y: 4, width: 663, height: 52, value: 'generatedAt' },
  { key: 'id_aho_movimiento', x: 1541, y: 4, width: 411, height: 48, value: 'transactionId' },
  { key: 'cod_transaccion', x: 32, y: 60, width: 1298, height: 52, value: 'transactionLabel' },
  { key: 'id_usuario', x: 1673, y: 60, width: 279, height: 52, value: 'submittedByUsername' },
  { key: 't_1', x: 32, y: 116, width: 283, height: 52, label: 'CUENTA:' },
  { key: 'compute_5', x: 338, y: 116, width: 347, height: 52, value: 'accountNo' },
  { key: 'compute_4', x: 704, y: 116, width: 1138, height: 52, value: 'productName' },
  { key: 't_3', x: 32, y: 172, width: 288, height: 60, label: 'NOMBRE:' },
  { key: 'compute_3', x: 338, y: 172, width: 1614, height: 52, value: 'holderName' },
  { key: 'monto_t', x: 32, y: 228, width: 283, height: 52, label: 'MONTO:' },
  { key: 'monto', x: 338, y: 228, width: 453, height: 56, value: 'amount' },
  { key: 't_2', x: 32, y: 288, width: 288, height: 60, label: 'EFECTIVO:' },
  { key: 'monto_efectivo', x: 338, y: 288, width: 453, height: 56, value: 'cashAmount' },
  { key: 't_4', x: 32, y: 348, width: 283, height: 60, label: 'CHEQUE:' },
  { key: 'monto_cheque', x: 338, y: 348, width: 453, height: 56, value: 'chequeAmount' },
  { key: 't_5', x: 32, y: 412, width: 283, height: 120, label: 'PERSONA RETIRA:', when: 'certificationPerson' },
  { key: 'persona_mov', x: 338, y: 420, width: 1614, height: 56, value: 'withdrawnByLine', when: 'certificationPerson' }
];

export function visibleSlipFields(mode: 'receipt' | 'certification', slip: SlipVisibility): SlipField[] {
  const fields = mode === 'certification' ? CERTIFICATION_FIELDS : RECEIPT_FIELDS;
  return fields.filter((field) => {
    if (field.when === 'note') {
      return !!slip.note && slip.note.trim() !== '';
    }
    if (field.when === 'personRole') {
      return !!slip.personRoleLabel;
    }
    if (field.when === 'extraPerson') {
      return slip.showExtraPerson;
    }
    if (field.when === 'certificationPerson') {
      return slip.showCertificationPerson;
    }
    return true;
  });
}

export function slipCanvasHeight(mode: 'receipt' | 'certification'): number {
  return mode === 'certification' ? 540 : DETAIL_ORIGIN + 1020;
}
