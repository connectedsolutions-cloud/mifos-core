import { of } from 'rxjs';
import { PrintDocumentsService } from './print-documents.service';
import { buildTemplatePdf } from './print-template-pdf';
jest.mock('./print-template-pdf', () => ({ buildTemplatePdf: jest.fn() }));

describe('account document integration', () => {
  const save = jest.fn();
  let http: any;
  let dialog: any;
  let snack: any;
  let service: PrintDocumentsService;
  beforeEach(() => {
    (buildTemplatePdf as jest.Mock).mockReturnValue({ save });
    save.mockClear();
    http = {
      get: jest.fn((url: string) => {
        if (url.startsWith('/savingsaccounts/')) {
          return of({
            id: 1,
            clientId: 2,
            accountNo: 'DEMO-V',
            currency: { code: 'USD' },
            nominalAnnualInterestRate: 3,
            minRequiredOpeningBalance: 5,
            timeline: { submittedOnDate: [
                2026,
                11,
                19
              ] }
          });
        }
        if (url.startsWith('/clients/')) {
          return of({ displayName: 'PERSONA DE EJEMPLO', dateOfBirth: [
              1986,
              11,
              19
            ] });
        }
        throw new Error('Unexpected API read ' + url);
      })
    };
    dialog = {
      open: jest.fn((_component: unknown, options: any) => ({
        afterClosed: () =>
          of(
            Object.fromEntries(
              options.data.fields.map((field: any) => [
                field.key,
                field.value || (field.key === 'opening_amount' ? '500.00' : 'DATO CONFIRMADO')
              ])
            )
          )
      }))
    };
    snack = { open: jest.fn() };
    service = new PrintDocumentsService(http, dialog, snack, { instant: (key: string) => key } as any);
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        id: 'savings-contract',
        version: 'test',
        landscape: false,
        pages: [
          [
            {
              type: 'paragraph',
              text: '{{account_number}} {{opening_amount}} {{holder_age_words}} {{authorizer_name}}'
            }
          ]

        ]
      })
    });
  });
  it('binds the saved account and calculated age and asks for the actual opening amount', async () => {
    expect(await service.download('savings-contract', 1)).toBe(true);
    const fields = dialog.open.mock.calls[0][1].data.fields;
    expect(fields.find((field: any) => field.key === 'account_number')).toMatchObject({
      value: 'DEMO-V',
      readOnly: true
    });
    expect(fields.find((field: any) => field.key === 'opening_amount').value).toBe('');
    expect(fields.find((field: any) => field.key === 'holder_age_words').value).toBe('CUARENTA');
    expect(save).toHaveBeenCalledWith('savings-contract-1.pdf');
  });
  it('canceling field review produces no PDF or state mutation', async () => {
    dialog.open.mockReturnValue({ afterClosed: () => of(undefined) });
    expect(await service.download('savings-contract', 1)).toBe(false);
    expect(save).not.toHaveBeenCalled();
    expect(http.post).toBeUndefined();
  });
  it('refuses an unfunded fixed-deposit certificate before document generation', async () => {
    http.get.mockReturnValue(of({ clientId: 2, currency: { code: 'USD' }, status: { id: 200 } }));
    expect(await service.download('fixed-deposit-certificate', 1)).toBe(false);
    expect(save).not.toHaveBeenCalled();
    expect(snack.open).toHaveBeenCalled();
  });
});
