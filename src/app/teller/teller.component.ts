/** Angular Imports */
import { Component, OnDestroy, OnInit } from '@angular/core';
import { RouterLinkActive, RouterOutlet } from '@angular/router';
import { Observable, of, Subject } from 'rxjs';
import { catchError, map, switchMap, takeUntil } from 'rxjs/operators';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';
import { OrganizationService } from 'app/organization/organization.service';
import { SettingsService } from 'app/settings/settings.service';
import { CashierSession, CashierSessionService } from './cashier-session.service';
import { RecoveryReceiptLauncherComponent } from 'app/loans/recovery-receipts/recovery-receipt-launcher.component';
import { CajaDefaultViewComponent } from './caja-default-view/caja-default-view.component';

/**
 * Teller component.
 * Shell for teller/cashier operations. When no active cashier session, shows default view (Aperturar caja).
 * When a session exists, shows the till identity and Operaciones, Desembolsos, Pagos.
 */
@Component({
  selector: 'mifosx-teller',
  templateUrl: './teller.component.html',
  styleUrls: ['./teller.component.scss'],
  imports: [
    ...STANDALONE_SHARED_IMPORTS,
    RouterLinkActive,
    RouterOutlet,
    RecoveryReceiptLauncherComponent,
    CajaDefaultViewComponent
  ]
})
export class TellerComponent implements OnInit, OnDestroy {
  /** True when the user has an active cashier session (has opened a till). */
  hasCashierSession = false;

  /** Two-digit (or longer) till badge shown in the header. */
  tellerBadge = '';

  /** Till name and cashier, e.g. "Caja 03 · Ana Morales". */
  tellerHeading = '';

  /** Office name for the active till. */
  officeName = '';

  /** Accounting date from application settings. */
  businessDate: Date | null = null;

  private readonly destroy$ = new Subject<void>();

  constructor(
    private cashierSessionService: CashierSessionService,
    private organizationService: OrganizationService,
    private settingsService: SettingsService
  ) {}

  ngOnInit(): void {
    this.cashierSessionService
      .getActiveSession()
      .pipe(
        takeUntil(this.destroy$),
        switchMap((session) => this.loadIdentity(session))
      )
      .subscribe((identity) => {
        if (!identity) {
          return;
        }
        this.applyTeller(identity.session, identity.teller);
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private loadIdentity(session: CashierSession | null): Observable<{ session: CashierSession; teller: any } | null> {
    this.hasCashierSession = !!session;
    this.businessDate = this.readBusinessDate();
    if (session?.tellerId == null) {
      this.clearIdentity();
      return of(null);
    }
    this.applySession(session);
    return this.organizationService.getTeller(String(session.tellerId)).pipe(
      map((teller) => ({ session, teller })),
      catchError(() => of({ session, teller: null }))
    );
  }

  private applySession(session: CashierSession): void {
    const staffName = session.staffName?.trim() ?? '';
    const tellerName = session.tellerName?.trim() ?? '';
    this.tellerBadge = this.badgeFromName(tellerName, session.tellerId);
    this.tellerHeading = this.headingFrom(tellerName, staffName);
  }

  private applyTeller(session: CashierSession, teller: any): void {
    const tellerName = (teller?.name ?? session.tellerName ?? '').trim();
    const staffName = session.staffName?.trim() ?? '';
    this.tellerBadge = this.badgeFromName(tellerName, session.tellerId);
    this.tellerHeading = this.headingFrom(tellerName, staffName);
    this.officeName = teller?.officeName?.trim() ?? '';
  }

  private clearIdentity(): void {
    this.tellerBadge = '';
    this.tellerHeading = '';
    this.officeName = '';
  }

  private badgeFromName(name: string, tellerId: number | null | undefined): string {
    const digits = name.match(/\d+/)?.[0] ?? (tellerId != null ? String(tellerId) : '');
    if (!digits) {
      return '—';
    }
    return digits.length < 2 ? digits.padStart(2, '0') : digits;
  }

  private headingFrom(tellerName: string, staffName: string): string {
    const caja = /caja/i.test(tellerName) ? tellerName : tellerName || `Caja ${this.tellerBadge}`;
    return staffName ? `${caja} · ${staffName}` : caja;
  }

  private readBusinessDate(): Date | null {
    try {
      const date = this.settingsService.businessDate;
      return date instanceof Date && !Number.isNaN(date.getTime()) ? date : null;
    } catch {
      return null;
    }
  }
}
