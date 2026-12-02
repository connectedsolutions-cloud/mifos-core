import { ProfileComponent } from './profile.component';

describe('ProfileComponent linked employee', () => {
  function create(credentials: any, userData?: any): ProfileComponent {
    const component = new ProfileComponent(
      { getCredentials: () => credentials } as any,
      {} as any,
      { tenantIdentifier: 'default' } as any,
      {} as any,
      {} as any
    );
    component.profileData = credentials;
    if (userData !== undefined) {
      component.userData = userData;
    }
    return component;
  }

  it('shows the staff record returned with the user', () => {
    const component = create(
      { staffId: 3, staffDisplayName: 'Stale Name' },
      { staff: { id: 9, displayName: 'Ana López' } }
    );

    expect(component.linkedEmployee).toEqual({ id: 9, displayName: 'Ana López' });
    expect(component.linkedEmployeeName).toBe('Ana López (9)');
  });

  it('uses signed-in credentials until the user record loads', () => {
    const component = create({ staffId: 4, staffDisplayName: 'Rob Manager' });

    expect(component.linkedEmployee).toEqual({ id: 4, displayName: 'Rob Manager' });
    expect(component.linkedEmployeeName).toBe('Rob Manager (4)');
  });

  it('reports no linked employee once the user record has none', () => {
    const component = create({ staffId: 4, staffDisplayName: 'Rob Manager' }, { staff: null });

    expect(component.linkedEmployee).toBeNull();
    expect(component.linkedEmployeeName).toBe('');
  });
});
