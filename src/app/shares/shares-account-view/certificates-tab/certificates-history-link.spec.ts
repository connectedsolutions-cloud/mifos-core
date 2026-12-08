import { TestBed } from '@angular/core/testing';
import { of, BehaviorSubject } from 'rxjs';
import { convertToParamMap } from '@angular/router';
import { CertificatesTabComponent } from './certificates-tab.component';

describe('Share certificate history deep links', () => {
  const params = new BehaviorSubject(convertToParamMap({ certificateId: '10' }));
  let component: CertificatesTabComponent;
  const shares = {
    getShareCertificates: jest.fn(),
    getShareCertificate: jest.fn()
  };
  beforeEach(() => {
    TestBed.configureTestingModule({});
    params.next(convertToParamMap({ certificateId: '10' }));
    shares.getShareCertificates.mockReturnValue(
      of([
        { id: 10 },
        { id: 11 }])
    );
    shares.getShareCertificate.mockImplementation((id: number) => of({ id, shareAccountId: 9 }));
    const route = {
      parent: {
        snapshot: { paramMap: convertToParamMap({ shareAccountId: '9' }) },
        data: of({ sharesAccountData: { id: 9 } })
      },
      queryParamMap: params
    };
    component = TestBed.runInInjectionContext(
      () => new CertificatesTabComponent({} as any, {} as any, {} as any, route as any, shares as any)
    );
  });
  it('opens the exact account-local certificate and reacts to a different selected ID', () => {
    component.ngOnInit();
    expect(component.selected.id).toBe(10);
    params.next(convertToParamMap({ certificateId: '11' }));
    expect(component.selected.id).toBe(11);
  });
  it('does not request a foreign or malformed certificate from a URL', () => {
    component.ngOnInit();
    shares.getShareCertificate.mockClear();
    params.next(convertToParamMap({ certificateId: '999' }));
    expect(component.selected).toBeNull();
    expect(shares.getShareCertificate).not.toHaveBeenCalled();
  });
});
