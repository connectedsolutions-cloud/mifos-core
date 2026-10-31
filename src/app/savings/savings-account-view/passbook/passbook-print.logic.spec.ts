import { advanceCursor, isExactPassbookNumber, streamRow } from './passbook-print.logic';
import { RECEIPT_FIELDS, visibleSlipFields } from './movement-slip.logic';

describe('passbook print', () => {
  it('requires an exact three-digit booklet number', () => {
    expect(isExactPassbookNumber('007')).toBe(true);
    expect(isExactPassbookNumber('7')).toBe(false);
    expect(isExactPassbookNumber('07A')).toBe(false);
  });

  it('places line 1 on stream row 6 and keeps the book active after line 20', () => {
    expect(streamRow(1)).toBe(6);
    expect(advanceCursor(2, 20, 1)).toEqual({ page: 3, line: 1, full: false });
  });

  it('does not draw the company name or a signature line', () => {
    expect(RECEIPT_FIELDS.some((field) => field.key === 'compute_1' || field.key === 'l_2')).toBe(false);
    const deposit = visibleSlipFields('receipt', {
      note: '',
      personRoleLabel: null,
      showExtraPerson: false,
      showCertificationPerson: false
    });
    expect(deposit.some((field) => field.key === 'persona_realiza' || field.key === 'compute_8')).toBe(false);
    const beneficiary = visibleSlipFields('receipt', {
      note: 'Ahorro',
      personRoleLabel: 'Beneficiario',
      showExtraPerson: true,
      showCertificationPerson: false
    });
    expect(beneficiary.some((field) => field.key === 'compute_8')).toBe(true);
    expect(beneficiary.some((field) => field.key === 't_10')).toBe(true);
    const certification = visibleSlipFields('certification', {
      note: '',
      personRoleLabel: null,
      showExtraPerson: false,
      showCertificationPerson: false
    });
    expect(certification.some((field) => field.key === 't_5' || field.key === 'persona_mov')).toBe(false);
  });
});
