import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { AuthenticationService } from 'app/core/authentication/authentication.service';
import { deniedLoanSection, LoanSectionAccessComponent } from './loan-section-access.component';

@Component({ template: 'Authorized content' })
class AuthorizedSectionComponent {}

describe('Grouped loan section authorization', () => {
  let permissions: string[];
  let resolveNotes: jest.Mock;
  let resolveTable: jest.Mock;
  beforeEach(() => {
    permissions = ['READ_LOAN'];
    resolveNotes = jest.fn((): unknown[] => []);
    resolveTable = jest.fn(() => ({}));
    TestBed.configureTestingModule({
      imports: [TranslateModule.forRoot()],
      providers: [
        { provide: AuthenticationService, useValue: { getCredentials: () => ({ permissions }) } },
        provideRouter([
          {
            path: 'notes',
            component: LoanSectionAccessComponent,
            canMatch: [deniedLoanSection],
            data: { sectionPermission: 'READ_LOANNOTE' }
          },
          { path: 'notes', component: AuthorizedSectionComponent, resolve: { notes: resolveNotes } },
          {
            path: 'datatables',
            children: [
              { path: ':datatableName', component: LoanSectionAccessComponent, canMatch: [deniedLoanSection] },
              { path: ':datatableName', component: AuthorizedSectionComponent, resolve: { table: resolveTable } }
            ]
          },
          { path: 'loan-documents', component: AuthorizedSectionComponent }
        ])

      ]
    });
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('es-MX', { loanNavigation: { accessDenied: 'No tienes acceso a esta información' } });
    translate.use('es-MX');
  });

  it('blocks notes before resolving data while leaving an authorized sibling accessible', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/notes', LoanSectionAccessComponent);
    expect(harness.routeNativeElement?.textContent).toContain('No tienes acceso a esta información');
    expect(resolveNotes).not.toHaveBeenCalled();
    await harness.navigateByUrl('/loan-documents', AuthorizedSectionComponent);
    expect(harness.routeNativeElement?.textContent).toContain('Authorized content');
  });

  it('checks the exact datatable permission for direct and repeated navigation', async () => {
    const harness = await RouterTestingHarness.create();
    permissions.push('READ_credesal_loan_mora_terms');
    await harness.navigateByUrl('/datatables/credesal_loan_mora_terms', AuthorizedSectionComponent);
    expect(resolveTable).toHaveBeenCalledTimes(1);
    await harness.navigateByUrl('/datatables/credesal_loan_legacy_timeline', LoanSectionAccessComponent);
    expect(resolveTable).toHaveBeenCalledTimes(1);
  });

  it.each([
    'READ_LOANNOTE',
    'ALL_FUNCTIONS_READ',
    'ALL_FUNCTIONS'
  ])('honors the existing %s grant', async (permission) => {
    permissions.push(permission);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/notes', AuthorizedSectionComponent);
    expect(resolveNotes).toHaveBeenCalledTimes(1);
  });
});
