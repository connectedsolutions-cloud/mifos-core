import {
  canPrintFixedDepositCertificate,
  canPrintShareCertificate,
  isShareAccountEnabled
} from './certificate-print-eligibility';

describe('certificate action availability', () => {
  const deposit = { clientId: 1, depositAmount: 500, currency: { code: 'USD' } };
  it.each([
    100,
    200,
    400,
    500
  ])('disables the deposit action before activation or for rejected/withdrawn accounts (%s)', (id) => {
    expect(canPrintFixedDepositCertificate({ ...deposit, status: { id } })).toBe(false);
  });
  it.each([
    300,
    600,
    700,
    800
  ])('enables activated deposits and retains historical reprints (%s)', (id) => {
    expect(canPrintFixedDepositCertificate({ ...deposit, status: { id } })).toBe(true);
  });
  it('disables loading, unfunded, non-client and unsupported currency states', () => {
    expect(canPrintFixedDepositCertificate(undefined)).toBe(false);
    expect(canPrintFixedDepositCertificate({ ...deposit, depositAmount: 0, status: { id: 300 } })).toBe(false);
    expect(canPrintFixedDepositCertificate({ ...deposit, clientId: null, status: { id: 300 } })).toBe(false);
    expect(canPrintFixedDepositCertificate({ ...deposit, currency: { code: 'EUR' }, status: { id: 300 } })).toBe(false);
  });
  it('keeps share menu disabled before activation even when a certificate is paid', () => {
    const certificate = { status: 'PAGADO', certificateNumber: 'DEMO-AP' };
    expect(isShareAccountEnabled(undefined)).toBe(false);
    expect(canPrintShareCertificate({ status: { id: 200 } }, certificate)).toBe(false);
    expect(canPrintShareCertificate({ status: { id: 300 } }, certificate)).toBe(true);
  });
  it('requires selection and a definitive paid certificate after activation', () => {
    const account = { status: { id: 300 } };
    expect(canPrintShareCertificate(account, undefined)).toBe(false);
    expect(canPrintShareCertificate(account, { status: 'EMITIDO', certificateNumber: 'DEMO-AP' })).toBe(false);
    expect(canPrintShareCertificate(account, { status: 'PAGADO' })).toBe(false);
  });
});
