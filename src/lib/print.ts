/**
 * The document templates the main site prints, shared by the phone screens.
 *
 * Schemes of work, lesson plans and records of work are the same KICD forms on
 * both clients, so the markup and the page CSS live here instead of being
 * rebuilt in each screen: a scheme printed on the phone has the same columns,
 * headings and meta block as the one downloaded from the web app.
 */
export const escapeHtml = (value: unknown) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export const textHtml = (value: unknown) => escapeHtml(value).replace(/\r?\n/g, '<br>');

/** "Term 1 2026" → "TERM 1", the heading form used on the printed forms. */
export const termLabel = (term: string) => String(term || '').replace(/\s+\d{4}$/, '').toUpperCase();

/** 2026-03-04 → 04/03/2026, the date format used in the record book. */
export const displayDate = (value: string) => {
  const parts = String(value || '').split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : String(value || '');
};

export function printDocument(title: string, body: string, extraCss = '') {
  const win = window.open('', '_blank');
  if (!win) return false;
  win.document.open();
  win.document.write(`<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<style>
  @page { size: A4 portrait; margin: 12mm; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    background: #fff;
    color: #000;
    font-family: "Times New Roman", Times, serif;
    font-size: 11pt;
    line-height: 1.35;
  }
  h1 { font-size: 14pt; text-align: center; text-transform: uppercase; margin: 0 0 10px; }
  .meta { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
  .meta td { padding: 2px 4px 2px 0; vertical-align: top; font-size: 10.5pt; }
  .label { font-weight: bold; text-transform: uppercase; white-space: nowrap; }
  .line { margin: 6px 0; }
  .section { margin-top: 7px; page-break-inside: avoid; }
  .section .heading { font-weight: bold; text-transform: uppercase; margin-bottom: 1px; }
  .section .body { white-space: pre-wrap; min-height: 17px; padding: 1px 0 3px; border-bottom: 1px dotted #777; }
  .record-table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  .record-table th, .record-table td {
    border: 1px solid #000;
    padding: 4px;
    vertical-align: top;
    font-size: 8.5pt;
    word-wrap: break-word;
  }
  .record-table th { background: #eee; text-align: left; font-size: 8pt; }
  .empty { color: #444; }
  ${extraCss}
</style>
</head>
<body>${body}</body>
</html>`);
  win.document.close();
  win.focus();
  window.setTimeout(() => win.print(), 350);
  return true;
}

/** The scheme table styling, matching the document the web app downloads. */
export const SCHEME_PRINT_CSS = `
  @page { size: A4 landscape; margin: 10mm; }
  body { font-family: Arial, sans-serif; font-size: 8pt; }
  h2 { text-align: center; font-size: 12pt; text-transform: uppercase; margin: 0 0 8px; }
  .meta { display: flex; justify-content: space-between; font-size: 9px; margin-bottom: 8px; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  th, td { border: 1px solid #000; padding: 3px; font-size: 8px; vertical-align: top; }
  th { background: #eee; font-weight: bold; text-align: left; }
`;
