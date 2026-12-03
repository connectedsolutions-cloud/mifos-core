import { comiteApplyErrorText } from './comite-apply-error';

describe('comiteApplyErrorText', () => {
  const translate = (key: string, params?: { params?: Array<{ value?: string }> }) => {
    const values = params?.params || [];
    if (key === 'error.msg.sesion.comite.apply.disbursement.before.approval') {
      return `El préstamo ${values[0]?.value} tiene desembolso ${values[1]?.value} y aprobación ${values[2]?.value}.`;
    }
    if (key === 'error.msg.sesion.comite.apply.nothing.saved') {
      return 'No se guardó ningún cambio de esta sesión.';
    }
    return key;
  };

  it('shows every loan in the current language and says the session was not saved', () => {
    const text = comiteApplyErrorText(
      {
        errors: [
          {
            userMessageGlobalisationCode: 'error.msg.sesion.comite.apply.disbursement.before.approval',
            defaultUserMessage: 'Loan 000000528 was not approved.',
            args: [
              { value: '000000528' },
              { value: '2026-12-01' },
              { value: '2026-12-02' }]
          },
          {
            userMessageGlobalisationCode: 'error.msg.sesion.comite.apply.nothing.saved',
            defaultUserMessage: 'Nothing in this session was saved.'
          }
        ]
      },
      translate
    );

    expect(text).toContain('El préstamo 000000528');
    expect(text).toContain('2026-12-01');
    expect(text).toContain('2026-12-02');
    expect(text).toContain('No se guardó ningún cambio de esta sesión.');
  });

  it('shows the missing committee fee credit account with its loan and charge', () => {
    const text = comiteApplyErrorText(
      {
        errors: [
          {
            userMessageGlobalisationCode: 'error.msg.sesion.comite.apply.charge.credit.account.missing',
            defaultUserMessage: 'Missing credit account',
            args: [
              { value: '000000540' },
              { value: '881' }]
          }
        ]
      },
      (key, params) => {
        const values = (params as { params?: Array<{ value?: string }> })?.params || [];
        return key === 'error.msg.sesion.comite.apply.charge.credit.account.missing'
          ? `Préstamo ${values[0]?.value}: configure la cuenta de crédito del cargo ${values[1]?.value}.`
          : key;
      }
    );
    expect(text).toBe('Préstamo 000000540: configure la cuenta de crédito del cargo 881.');
  });

  it('uses the English API message when the screen language has no translation', () => {
    const text = comiteApplyErrorText({
      errors: [
        {
          userMessageGlobalisationCode: 'error.msg.missing',
          defaultUserMessage:
            'Loan 000000527 was not approved. The expected disbursement date is before the approval date.'
        }
      ]
    });

    expect(text).toBe('Loan 000000527 was not approved. The expected disbursement date is before the approval date.');
  });

  it('translates the loan status in a not-waiting failure', () => {
    const text = comiteApplyErrorText(
      {
        errors: [
          {
            userMessageGlobalisationCode: 'error.msg.sesion.comite.apply.loan.not.waiting',
            defaultUserMessage: 'Loan 000000528 cannot be approved because it is active.',
            args: [
              { value: '000000528' },
              { value: 'loanStatusType.active' },
              { value: 'active' }]
          }
        ]
      },
      (key, params) => {
        const values = (params as { params?: Array<{ value?: string }> })?.params || [];
        if (key === 'loanStatusType.active') {
          return 'activo';
        }
        if (key === 'error.msg.sesion.comite.apply.loan.not.waiting') {
          return `El préstamo ${values[0]?.value} está ${values[1]?.value}.`;
        }
        return key;
      }
    );

    expect(text).toBe('El préstamo 000000528 está activo.');
  });
});
