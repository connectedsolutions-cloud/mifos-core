import { loggedUserDisplayName, sessionUserLabel } from './logged-user-display-name';

describe('loggedUserDisplayName', () => {
  it('uses the linked employee name', () => {
    expect(
      loggedUserDisplayName({
        firstname: 'robert manager1',
        lastname: 'ayala',
        username: 'rob.manager',
        staff: { displayName: 'ayala, robert empleado 3' }
      })
    ).toBe('ayala, robert empleado 3');
  });

  it('uses the account name when the user has no employee', () => {
    expect(
      loggedUserDisplayName({
        firstname: 'robert-ejecutivo',
        lastname: 'test',
        username: 'robert-ejecutivo-2'
      })
    ).toBe('robert-ejecutivo test');
  });

  it('uses the username when the account has no name', () => {
    expect(loggedUserDisplayName({ username: 'rob.manager' })).toBe('rob.manager');
  });
});

describe('sessionUserLabel', () => {
  it('uses the employee name stored on the session', () => {
    expect(sessionUserLabel({ staffDisplayName: 'ayala, robert empleado 3', username: 'rob.manager' })).toBe(
      'ayala, robert empleado 3'
    );
  });

  it('uses the username when the session has no employee', () => {
    expect(sessionUserLabel({ username: 'robert-ejecutivo-2' })).toBe('robert-ejecutivo-2');
  });
});
