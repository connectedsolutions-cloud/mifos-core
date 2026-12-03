import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { fillPrintText, PrintTemplate, PrintValues } from './print-document.logic';

/** Same versioned text/merge definitions as the reviewed PDFs. Text is never interpreted as HTML. */
export function buildTemplatePdf(template: PrintTemplate, values: PrintValues): jsPDF {
  const pdf = new jsPDF({ orientation: template.landscape ? 'landscape' : 'portrait', unit: 'pt', format: 'letter' });
  const width = pdf.internal.pageSize.getWidth();
  const margin = 44;
  const bodyWidth = width - 2 * margin;
  let y = 38;
  const afterTable = () => {
    y = (pdf as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;
  };
  for (let index = 0; index < template.pages.length; index++) {
    if (index > 0) {
      pdf.addPage();
    }
    y = 38;
    for (const block of template.pages[index]) {
      if (block.type === 'table') {
        const rows = block.source
          ? (values[block.source] as Record<string, string>[]).map((row) => block.columns!.map((col) => row[col] ?? ''))
          : block.rows!.map((row) => row.map((cell) => fillPrintText(cell, values)));
        autoTable(pdf, {
          startY: y,
          margin: { left: margin, right: margin, bottom: 34 },
          head: [block.headers!],
          body: rows,
          theme: 'grid',
          styles: { font: 'helvetica', fontSize: 8, cellPadding: 4, overflow: 'linebreak' },
          headStyles: { fillColor: [
              242,
              242,
              242
            ], textColor: 20 },
          rowPageBreak: 'avoid'
        });
        afterTable();
      } else {
        const text = fillPrintText(block.text!, values);
        const signature = block.type === 'signature';
        const heading = block.type === 'heading';
        if (signature) {
          y += 28;
          const labels = text.split('|').map((label) => label.trim());
          const cellWidth = bodyWidth / labels.length;
          if (y + 45 > pdf.internal.pageSize.getHeight() - 34) {
            pdf.addPage();
            y = 38;
          }
          labels
            .filter((label) => !label.includes('___'))
            .forEach((label, i) => {
              pdf.setDrawColor(30);
              pdf.setLineWidth(0.5);
              pdf.line(margin + i * cellWidth + 12, y, margin + (i + 1) * cellWidth - 12, y);
            });
          autoTable(pdf, {
            startY: y + 4,
            margin: { left: margin, right: margin, bottom: 34 },
            body: [labels],
            theme: 'plain',
            tableWidth: bodyWidth,
            styles: { font: 'helvetica', fontSize: 9, cellPadding: 2, halign: 'center', overflow: 'linebreak' },
            rowPageBreak: 'avoid'
          });
          afterTable();
          continue;
        }
        autoTable(pdf, {
          startY: y,
          margin: { left: margin, right: margin, bottom: 34 },
          body: [[text]],
          tableWidth: bodyWidth,
          theme: 'plain',
          styles: {
            font: 'helvetica',
            fontSize: template.landscape ? 9 : 9.5,
            cellPadding: 0,
            overflow: 'linebreak',
            fontStyle: heading ? 'bold' : 'normal',
            halign: heading || signature ? 'center' : 'left'
          },
          rowPageBreak: 'avoid'
        });
        afterTable();
      }
    }
  }
  const pages = pdf.getNumberOfPages();
  for (let index = 1; index <= pages; index++) {
    pdf.setPage(index);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7);
    pdf.setTextColor(90);
    pdf.text(
      `${template.id} · ${template.version} · ${index}/${pages}`,
      margin,
      pdf.internal.pageSize.getHeight() - 18
    );
  }
  return pdf;
}
