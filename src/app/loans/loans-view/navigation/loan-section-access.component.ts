import { Component, inject } from '@angular/core';
import { CanMatchFn } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { AuthenticationService } from 'app/core/authentication/authentication.service';
import { hasLoanSectionPermission } from './loan-navigation.model';

/** Matched before the data route: denied sections never run its resolvers. */
export const deniedLoanSection: CanMatchFn = (route, segments) => {
  const permission =
    route.data?.['sectionPermission'] || (route.path === ':datatableName' ? 'READ_' + segments[0]?.path : undefined);
  return !hasLoanSectionPermission(inject(AuthenticationService).getCredentials()?.permissions || [], permission);
};

@Component({
  selector: 'mifosx-loan-section-access',
  imports: [TranslateModule],
  template: `<section class="loan-section-access" role="status">
    <h3>{{ 'loanNavigation.accessDenied' | translate }}</h3>
    <p>{{ 'loanNavigation.accessDeniedDescription' | translate }}</p>
  </section>`,
  styles: [
    `
      .loan-section-access {
        padding: 24px;
        text-align: center;
      }
    `

  ]
})
export class LoanSectionAccessComponent {}

/** These routes use existing components hosted by the navigation shell. */
@Component({ selector: 'mifosx-loan-operation-route', template: '' })
export class LoanOperationRouteComponent {}
