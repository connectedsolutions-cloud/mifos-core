import { EditSesionComiteComponent } from './edit-sesion-comite.component';

describe('Committee configured-method funding controls', () => {
  let component: EditSesionComiteComponent;
  let dialog: any;
  beforeEach(() => {
    dialog = { open: jest.fn() };
    component = new EditSesionComiteComponent(
      {} as any,
      {} as any,
      {} as any,
      dialog,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any
    );
    component.session = {
      disbursalSummary: [{ cashAmount: 1152.54, nonCashAmount: 100, unknownMethodCount: 0, missingAmountCount: 0 }],
      fundingPendingFlowIds: []
    };
  });
  it('allows cash funding only when selected methods/amounts are complete', () => {
    expect(component.canCreateCashFunding).toBe(true);
    component.session.disbursalSummary[0].unknownMethodCount = 1;
    expect(component.canCreateCashFunding).toBe(false);
    component.session.disbursalSummary[0].unknownMethodCount = 0;
    component.session.disbursalSummary[0].cashAmount = 0;
    expect(component.canCreateCashFunding).toBe(false);
  });
  it('blocks creation and exposes an existing flow even after completion', () => {
    component.session.fundingPendingFlowIds = [6];
    expect(component.fundingPendingFlowIds).toEqual([6]);
    expect(component.canCreateCashFunding).toBe(false);
    component.openCrearPendienteTransferirFondosDialog();
    expect(dialog.open).not.toHaveBeenCalled();
  });
  it('fails closed when the authoritative overview is not yet loaded', () => {
    delete component.session.disbursalSummary;
    expect(component.canCreateCashFunding).toBe(false);
  });
});
