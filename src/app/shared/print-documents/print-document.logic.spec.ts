import {
  ageOn,
  amountWords,
  dateWords,
  fillPrintText,
  numberWords,
  validateBeneficiaries
} from './print-document.logic';
describe('document merge safety', () => {
  it('keeps date-only values and ages independent of browser timezone', () => {
    expect(
      dateWords([
        2026,
        11,
        19
      ])
    ).toBe('DIECINUEVE DE NOVIEMBRE DE DOS MIL VEINTISÉIS');
    expect(
      ageOn(
        [
          2000,
          11,
          20
        ],
        '2026-11-19'
      )
    ).toBe('25');
    expect(
      ageOn(
        '2000-11-19',
        [
          2026,
          11,
          19
        ]
      )
    ).toBe('26');
  });
  it('does not silently replace missing required values', () => {
    expect(() => fillPrintText('{{holder}}', {})).toThrow('holder');
    expect(fillPrintText('{{holder}}', { holder: '<img src=x>' })).toBe('<img src=x>');
  });
  it('uses monetary cents and Spanish number wording', () => {
    expect(amountWords(1011.11)).toBe('MIL ONCE 11/100 DÓLARES DE LOS ESTADOS UNIDOS DE AMÉRICA');
    expect(numberWords(25)).toBe('VEINTICINCO');
    expect(() => numberWords(NaN)).toThrow();
  });
  it('requires beneficiary allocations to reconcile', () => {
    expect(() =>
      validateBeneficiaries([
        { percentage: '60' },
        { percentage: '40' }])
    ).not.toThrow();
    expect(() => validateBeneficiaries([{ percentage: '50' }])).toThrow();
    expect(() => validateBeneficiaries([{ percentage: 'bad' }])).toThrow();
  });
});
