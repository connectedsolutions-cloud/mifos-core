/** Keep menu and download guards aligned; unknown/loading states are disabled. */
export function canPrintFixedDepositCertificate(account: any): boolean {
  return !!account?.clientId && account.currency?.code === 'USD' && Number(account.depositAmount) > 0 && [
      300,
      600,
      700,
      800
    ].includes(account.status?.id);
}

export function isShareAccountEnabled(account: any): boolean {
  return account?.status?.id === 300;
}

export function canPrintShareCertificate(account: any, certificate: any): boolean {
  return isShareAccountEnabled(account) && certificate?.status === 'PAGADO' && !!certificate.certificateNumber;
}
