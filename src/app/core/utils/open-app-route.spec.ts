import { buildAppRouteAbsoluteUrl, openAppRouteInNewTab, reclaimMirroredSessionAuth } from './open-app-route';

describe('openAppRouteInNewTab', () => {
  const router = {
    createUrlTree: jest.fn(() => ({})),
    serializeUrl: jest.fn(() => '/dte-preview?loanTransactionId=10')
  };
  const location = {
    prepareExternalUrl: jest.fn((path: string) => (path.startsWith('#') ? path : `#${path}`))
  };

  let openSpy: jest.SpyInstance;

  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    openSpy = jest.spyOn(window, 'open').mockImplementation(() => null);
  });

  afterEach(() => {
    openSpy.mockRestore();
    sessionStorage.clear();
    localStorage.clear();
  });

  it('opens hash-based app URL in a new tab', () => {
    openAppRouteInNewTab(router as any, location as any, ['/dte-preview'], { loanTransactionId: 10 });

    expect(location.prepareExternalUrl).toHaveBeenCalledWith('/dte-preview?loanTransactionId=10');
    expect(window.open).toHaveBeenCalledWith(
      `${window.location.origin}/#/dte-preview?loanTransactionId=10`,
      '_blank',
      'noopener,noreferrer'
    );
  });

  it('mirrors session auth into localStorage so the new tab can authenticate', () => {
    sessionStorage.setItem('mifosXCredentials', JSON.stringify({ username: 'u', rememberMe: false }));
    sessionStorage.setItem(
      'mifosXTwoFactorAuthenticationToken',
      JSON.stringify({ token: 't', validTo: Date.now() + 60000 })
    );

    openAppRouteInNewTab(router as any, location as any, ['/dte-preview']);

    expect(localStorage.getItem('mifosXCredentials')).toBe(sessionStorage.getItem('mifosXCredentials'));
    expect(localStorage.getItem('mifosXTwoFactorAuthenticationToken')).toBe(
      sessionStorage.getItem('mifosXTwoFactorAuthenticationToken')
    );
  });

  it('buildAppRouteAbsoluteUrl includes origin and hash path', () => {
    router.serializeUrl.mockReturnValue('/dte-preview?sample=1');
    const url = buildAppRouteAbsoluteUrl(router as any, location as any, ['/dte-preview'], { sample: '1' });
    expect(url).toBe(`${window.location.origin}/#/dte-preview?sample=1`);
  });
});

describe('reclaimMirroredSessionAuth', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
  });

  afterEach(() => {
    sessionStorage.clear();
    localStorage.clear();
  });

  it('moves a session-only mirror into sessionStorage and drops the local copy', () => {
    const credentials = JSON.stringify({ username: 'u', rememberMe: false });
    localStorage.setItem('mifosXCredentials', credentials);
    localStorage.setItem('mifosXImpersonation', '{"targetUserId":4}');

    reclaimMirroredSessionAuth();

    expect(sessionStorage.getItem('mifosXCredentials')).toBe(credentials);
    expect(sessionStorage.getItem('mifosXImpersonation')).toBe('{"targetUserId":4}');
    expect(localStorage.getItem('mifosXCredentials')).toBeNull();
    expect(localStorage.getItem('mifosXImpersonation')).toBeNull();
  });

  it('leaves a Remember me login in localStorage', () => {
    const credentials = JSON.stringify({ username: 'u', rememberMe: true });
    localStorage.setItem('mifosXCredentials', credentials);

    reclaimMirroredSessionAuth();

    expect(localStorage.getItem('mifosXCredentials')).toBe(credentials);
    expect(sessionStorage.getItem('mifosXCredentials')).toBeNull();
  });

  it('keeps the current session and removes a leftover local mirror', () => {
    const sessionCredentials = JSON.stringify({ username: 'current', rememberMe: false });
    sessionStorage.setItem('mifosXCredentials', sessionCredentials);
    localStorage.setItem('mifosXCredentials', JSON.stringify({ username: 'stale', rememberMe: false }));

    reclaimMirroredSessionAuth();

    expect(sessionStorage.getItem('mifosXCredentials')).toBe(sessionCredentials);
    expect(localStorage.getItem('mifosXCredentials')).toBeNull();
  });
});
