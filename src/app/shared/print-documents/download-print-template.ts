import { buildTemplatePdf } from './print-template-pdf';
import { PrintTemplate, PrintTemplateId, PrintValues } from './print-document.logic';

/** Loads a versioned print template and saves the filled PDF. Callers supply the values. */
export async function downloadPrintTemplate(
  kind: PrintTemplateId,
  values: PrintValues,
  filename: string
): Promise<void> {
  const response = await fetch(new URL(`assets/print-templates/${kind}.template.json`, document.baseURI));
  if (!response.ok) {
    throw new Error('Template unavailable');
  }
  const template: PrintTemplate = await response.json();
  if (template.id !== kind) {
    throw new Error('Template mismatch');
  }
  const safe = filename.replace(/[^a-zA-Z0-9-]/g, '');
  buildTemplatePdf(template, values).save(`${safe || kind}.pdf`);
}
