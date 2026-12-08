import { TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { of } from 'rxjs';
import { SavingsService } from 'app/savings/savings.service';
import { SettingsService } from 'app/settings/settings.service';
import { Dates } from 'app/core/utils/dates';
import { AuthenticationService } from 'app/core/authentication/authentication.service';
import { SavingsPassbookTabComponent } from '../passbook/savings-passbook-tab.component';

describe('Savings history passbook evidence deep link', () => {
  let service: { listSavingsPassbooks: jest.Mock; getSavingsPassbook: jest.Mock };
  const params = convertToParamMap({ passbookId: '2', eventId: '42' });
  const route = {
    parent: {
      snapshot: {
        params: { savingAccountId: '9' },
        data: { savingsAccountData: { accountNo: 'fixture-9', clientName: 'Fixture holder' } }
      }
    },
    snapshot: { queryParamMap: params },
    queryParamMap: of(params)
  };

  beforeEach(async () => {
    service = {
      listSavingsPassbooks: jest.fn().mockReturnValue(
        of([
          { id: 1, status: 'ACTIVE' },
          { id: 2, status: 'REPLACED' }
        ])
      ),
      getSavingsPassbook: jest.fn().mockReturnValue(
        of({ id: 2, status: 'REPLACED', events: [{ id: 42, type: 'REPLACE', effectiveDate: [
                2026,
                12,
                7
              ], reasonText: 'Fixture replacement' }] })
      )
    };
    await TestBed.configureTestingModule({
      imports: [
        SavingsPassbookTabComponent,
        TranslateModule.forRoot(),
        NoopAnimationsModule
      ],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: route },
        { provide: SavingsService, useValue: service },
        { provide: SettingsService, useValue: { dateFormat: 'dd MMMM yyyy', language: { code: 'en-US' } } },
        { provide: Dates, useValue: { formatDate: jest.fn() } },
        {
          provide: AuthenticationService,
          useValue: { getCredentials: () => ({ permissions: ['READ_SAVINGSPASSBOOK'] }) }
        }
      ]
    }).compileComponents();
  });

  it('opens the requested replaced book and highlights the exact persisted event rather than the active book', () => {
    const fixture = TestBed.createComponent(SavingsPassbookTabComponent);
    fixture.detectChanges();
    expect(service.getSavingsPassbook).toHaveBeenCalledWith('9', 2);
    expect(service.getSavingsPassbook).not.toHaveBeenCalledWith('9', 1);
    expect(fixture.nativeElement.querySelector('.passbook-event-history article.selected').textContent).toContain(
      '#42'
    );
    expect(fixture.nativeElement.querySelector('.passbook-event-history article.selected').textContent).toContain(
      'Fixture replacement'
    );
  });

  it('shows a missing-record notice instead of substituting an unrelated active passbook', () => {
    service.listSavingsPassbooks.mockReturnValue(of([{ id: 1, status: 'ACTIVE' }]));
    const fixture = TestBed.createComponent(SavingsPassbookTabComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain(
      'savingsHistory.passbookMissing'
    );
    expect(service.getSavingsPassbook).not.toHaveBeenCalled();
  });
});
