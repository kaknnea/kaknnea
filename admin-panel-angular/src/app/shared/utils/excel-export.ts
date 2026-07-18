export type ExcelCell = string | number | boolean | null | undefined;

export type ExcelSection = {
  title?: string;
  headers: ExcelCell[];
  rows: ExcelCell[][];
  footerRows?: ExcelCell[][];
};

export type ExcelExportConfig = {
  fileName: string;
  title: string;
  subtitle?: string;
  sections: ExcelSection[];
};

const FONT_STACK = "'Khmer OS Battambang', 'Khmer OS', Battambang, Arial, sans-serif";

export function exportStyledExcel(config: ExcelExportConfig) {
  const safeFileName = config.fileName.endsWith('.xls') ? config.fileName : `${config.fileName}.xls`;
  const html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
      <head>
        <meta charset="UTF-8" />
        <!--[if gte mso 9]>
        <xml>
          <x:ExcelWorkbook>
            <x:ExcelWorksheets>
              <x:ExcelWorksheet>
                <x:Name>Report</x:Name>
                <x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions>
              </x:ExcelWorksheet>
            </x:ExcelWorksheets>
          </x:ExcelWorkbook>
        </xml>
        <![endif]-->
        <style>
          body, table { font-family: ${FONT_STACK}; color: #172033; }
          .report-title { font-size: 18pt; font-weight: 700; color: #123c35; }
          .report-subtitle { font-size: 10pt; color: #5b6b7d; }
          .section-title { font-size: 12pt; font-weight: 700; color: #0f766e; padding-top: 16px; }
          table { border-collapse: collapse; width: 100%; }
          th { background: #e8f3ef; color: #123c35; font-weight: 700; border: 1px solid #b8c9c3; padding: 8px; }
          td { border: 1px solid #d8e1ea; padding: 7px; mso-number-format: "\\@"; }
          .footer td { background: #f4f7f9; font-weight: 700; }
        </style>
      </head>
      <body>
        <div class="report-title">${escapeHtml(config.title)}</div>
        ${config.subtitle ? `<div class="report-subtitle">${escapeHtml(config.subtitle)}</div>` : ''}
        ${config.sections.map(sectionHtml).join('<br/>')}
      </body>
    </html>`;
  const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeFileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

function sectionHtml(section: ExcelSection) {
  const rows = [
    headerRow(section.headers),
    ...section.rows.map((row) => bodyRow(row)),
    ...(section.footerRows || []).map((row) => bodyRow(row, true))
  ].join('');
  return `
    ${section.title ? `<div class="section-title">${escapeHtml(section.title)}</div>` : ''}
    <table>${rows}</table>
  `;
}

function headerRow(headers: ExcelCell[]) {
  return `<tr>${headers.map((cell) => `<th>${escapeHtml(cell)}</th>`).join('')}</tr>`;
}

function bodyRow(row: ExcelCell[], footer = false) {
  return `<tr class="${footer ? 'footer' : ''}">${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`;
}

function escapeHtml(value: ExcelCell) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
