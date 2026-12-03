import { buildDtePrintViewModel } from './dte-print-view.model';
import { enrichInvoiceWithLineTotals, resolveInvoiceLinesForPrint } from './dte-line-preview.mapper';
import { DtePrintInvoice } from './dte-print-pdf.service';
function fixture(): DtePrintInvoice {
  return {
    tipoDte: '14',
    selloRecibido: 'SELLO-PRUEBA',
    excludedSubjectDteJson: JSON.stringify({
      identificacion: {
        tipoDte: '14',
        codigoGeneracion: 'DEMO',
        numeroControl: 'DEMO-14',
        fecEmi: '2026-11-19',
        horEmi: '12:00:00',
        tipoMoneda: 'USD',
        tipoModelo: 1,
        tipoOperacion: 1,
        version: 1,
        ambiente: '00'
      },
      emisor: { nombre: 'CREDESAL', nit: 'DEMO' },
      sujetoExcluido: { nombre: 'PROVEEDOR DE EJEMPLO', tipoDocumento: '13', numDocumento: 'DEMO' },
      cuerpoDocumento: [
        {
          numItem: 1,
          cantidad: 1,
          uniMedida: 59,
          descripcion: 'SERVICIO',
          precioUni: 1011.11,
          montoDescu: 0,
          compra: 1011.11
        }
      ],
      resumen: {
        totalCompra: 1011.11,
        subTotal: 1011.11,
        ivaRete1: 0,
        reteRenta: 101.11,
        totalPagar: 910,
        totalLetras: 'NOVECIENTOS DIEZ 00/100 DÓLARES',
        condicionOperacion: 1
      }
    })
  };
}
describe('DTE 14 printing', () => {
  it('renders purchases and the exact stored withholdings, rather than sales totals', () => {
    const vm = buildDtePrintViewModel(fixture());
    expect(vm.detailColumns).toContain('Compras');
    expect(vm.detailColumns).toContain('Descuento');
    expect(vm.totals.find((row) => row.label === 'Retención renta (-)')?.value).toContain('101.11');
    expect(vm.totals.find((row) => row.label === 'Total a pagar')?.value).toContain('910.00');
    expect(vm.receptor.some((row) => row.label === 'No. crédito')).toBe(false);
  });
  it('preserves payable when generic loan line enrichment runs', () => {
    const invoice = { ...fixture(), totalPagar: 910, lines: [{ ventaGravada: 1011.11 }] };
    expect(enrichInvoiceWithLineTotals(invoice, invoice.lines).totalPagar).toBe(910);
    expect(resolveInvoiceLinesForPrint(invoice, { lines: [{ amount: 1 }] }, true)).toEqual(invoice.lines);
  });
  it('refuses missing purchase data and inconsistent withholdings', () => {
    expect(() => buildDtePrintViewModel({ tipoDte: '14' })).toThrow();
    const invoice = fixture();
    const dte = JSON.parse(invoice.excludedSubjectDteJson!);
    dte.resumen.totalPagar = 1011.11;
    expect(() => buildDtePrintViewModel({ ...invoice, excludedSubjectDteJson: JSON.stringify(dte) })).toThrow(
      'reconcile'
    );
  });
});
