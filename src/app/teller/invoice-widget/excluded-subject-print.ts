import { DtePrintInvoice, buildMhConsultaUrl } from './dte-print-pdf.service';
import type { DtePrintViewModel } from './dte-print-view.model';
import { displayValue, formatAddress, formatEmission, money } from './dte-print-formatters';

/** Read the persisted fiscal document; never reinterpret sales as purchases or recompute a tax rate. */
export function buildExcludedSubjectViewModel(invoice: DtePrintInvoice, currencyCode: string): DtePrintViewModel {
  const dte = invoice.excludedSubjectDteJson ? JSON.parse(invoice.excludedSubjectDteJson) : null;
  if (
    !dte ||
    dte.identificacion?.tipoDte !== '14' ||
    !dte.sujetoExcluido ||
    !Array.isArray(dte.cuerpoDocumento) ||
    !dte.cuerpoDocumento.length
  ) {
    throw new Error('Missing persisted DTE 14 purchase / excluded subject payload');
  }
  const id = dte.identificacion;
  const summary = dte.resumen;
  const amount = (value: unknown): number => {
    if (value == null || value === '' || !Number.isFinite(Number(value)) || Number(value) < 0) {
      throw new Error('Missing or invalid fiscal amount');
    }
    return Number(value);
  };
  const purchases = amount(summary?.totalCompra);
  const subtotal = amount(summary?.subTotal);
  const vat = amount(summary?.ivaRete1);
  const rent = amount(summary?.reteRenta);
  const payable = amount(summary?.totalPagar);
  if (Math.abs(subtotal - vat - rent - payable) > 0.011) {
    throw new Error('Withholdings do not reconcile');
  }
  const lines = dte.cuerpoDocumento;
  if (Math.abs(lines.reduce((sum: number, line: any) => sum + amount(line.compra), 0) - purchases) > 0.011) {
    throw new Error('Purchases do not reconcile');
  }
  if (!id.codigoGeneracion || !id.numeroControl || !id.fecEmi || !summary.totalLetras) {
    throw new Error('Incomplete DTE identification / total words');
  }
  const issuer = dte.emisor;
  const supplier = dte.sujetoExcluido;
  if (!issuer?.nombre || !supplier.nombre || !supplier.numDocumento || !supplier.tipoDocumento) {
    throw new Error('Incomplete issuer / excluded subject');
  }
  const emitted = {
    ...invoice,
    codigoGeneracion: id.codigoGeneracion,
    numeroControl: id.numeroControl,
    fecEmi: id.fecEmi,
    horEmi: id.horEmi,
    ambiente: id.ambiente
  };
  const field = (label: string, value: unknown) => ({
    label,
    value: displayValue(value == null ? undefined : String(value))
  });
  const address = (party: any) =>
    formatAddress(party.direccion?.complemento, party.direccion?.municipio, party.direccion?.departamento);
  const totals = [
    { label: 'Total compras', value: money(purchases, currencyCode) },
    ...(summary.descu ? [{ label: 'Descuento', value: money(amount(summary.descu), currencyCode) }] : []),
    { label: 'IVA retenido (-)', value: money(vat, currencyCode) },
    { label: 'Retención renta (-)', value: money(rent, currencyCode) },
    { label: 'Total a pagar', value: money(payable, currencyCode) }];
  return {
    documentTitle: 'FACTURA DE SUJETO EXCLUIDO',
    qrUrl: buildMhConsultaUrl(emitted),
    emission: formatEmission(emitted),
    currencyCode,
    identification: [
      field('Número de control', id.numeroControl),
      field('Código de generación', id.codigoGeneracion),
      field('Sello de recepción', invoice.selloRecibido),
      field('Modelo facturación', id.tipoModelo === 1 ? 'Previo' : id.tipoModelo),
      field('Versión JSON', id.version),
      field('Tipo transmisión', id.tipoOperacion === 1 ? 'Normal' : id.tipoOperacion),
      field('Fecha / hora emisión', formatEmission(emitted)),
      field('Moneda', id.tipoMoneda)],
    emisor: [
      field('Nombre', issuer.nombre),
      field('NIT', issuer.nit),
      field('NRC', issuer.nrc ?? invoice.emisorNrc),
      field('Dirección', address(issuer)),
      field('Teléfono', issuer.telefono),
      field('Correo', issuer.correo),
      field('Tipo establecimiento', issuer.tipoEstablecimiento),
      field('Giro', issuer.descActividad)],
    receptor: [
      field('Nombre', supplier.nombre),
      field('Tipo documento', supplier.tipoDocumento === '13' ? 'DUI' : supplier.tipoDocumento),
      field('No. documento', supplier.numDocumento),
      field('Dirección', address(supplier)),
      field('Teléfono', supplier.telefono),
      field('Correo', supplier.correo)],
    lines: [],
    detailColumns: [
      'N°',
      'Descripción',
      'Cantidad',
      'U/M',
      'P.U.',
      'Descuento',
      'Compras'
    ],
    detailRows: lines.map((line: any) => [
      String(line.numItem),
      String(line.descripcion ?? ''),
      String(amount(line.cantidad)),
      String(line.uniMedida ?? ''),
      money(amount(line.precioUni), currencyCode),
      money(amount(line.montoDescu), currencyCode),
      money(amount(line.compra), currencyCode)]),
    operationCondition:
      summary.condicionOperacion === 1
        ? 'Contado'
        : summary.condicionOperacion === 2
          ? 'Crédito'
          : String(summary.condicionOperacion ?? ''),
    totals,
    totalLetras: summary.totalLetras
  };
}
