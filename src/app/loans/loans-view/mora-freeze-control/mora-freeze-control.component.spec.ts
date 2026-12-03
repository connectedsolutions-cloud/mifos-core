import { of } from 'rxjs';
import { MoraFreezeControlComponent } from './mora-freeze-control.component';

describe('MoraFreezeControlComponent', () => {
  let component: MoraFreezeControlComponent;
  let service: any;
  beforeEach(() => {
    service = {
      getMoraFreeze: jest.fn().mockReturnValue(of({ moraFrozen: false, history: [] })),
      changeMoraFreeze: jest.fn().mockReturnValue(of({}))
    };
    component = new MoraFreezeControlComponent(
      service,
      { businessDate: '2026-10-24' } as any,
      { formatDate: () => '2026-10-24' } as any
    );
    component.loanId = '7';
    component.active = true;
    component.ngOnInit();
  });
  it('submits a past freeze date exactly as entered', () => {
    component.effectiveDate = '2026-09-01';
    component.reason = 'Agreement';
    component.submit();
    expect(service.changeMoraFreeze).toHaveBeenCalledWith('7', true, {
      effectiveDate: '2026-09-01',
      dateFormat: 'yyyy-MM-dd',
      locale: 'en',
      reason: 'Agreement'
    });
  });
  it('submits a past unfreeze date and filters history by action', () => {
    component.state = { moraFrozen: true, history: [{ action: 'MORA_FREEZE', effectiveDate: [
            2026,
            9,
            1
          ] }] };
    component.effectiveDate = '2026-09-15';
    component.submit();
    expect(service.changeMoraFreeze.mock.calls[0][1]).toBe(false);
    component.state = { history: [
        { action: 'MORA_FREEZE' },
        { action: 'MORA_UNFREEZE' }] };
    component.historyAction = 'MORA_UNFREEZE';
    expect(component.visibleHistory).toEqual([{ action: 'MORA_UNFREEZE' }]);
  });
  it('rejects future and out-of-order dates and inactive loans', () => {
    component.effectiveDate = '2026-10-25';
    component.submit();
    component.state = { moraFrozen: true, history: [{ effectiveDate: [
            2026,
            9,
            15
          ] }] };
    component.effectiveDate = '2026-09-14';
    component.submit();
    component.effectiveDate = '2026-09-20';
    component.active = false;
    component.submit();
    expect(service.changeMoraFreeze).not.toHaveBeenCalled();
  });
});
