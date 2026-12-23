import { rgb, StandardFonts, type PDFDocument } from 'pdf-lib';
import { safeText } from './vectorPdf';
export const sequence = (n: number) => String(n).padStart(2, '0');
export type Attachment = { title: string; path: string };
type WordRow = {
  title: string;
  scope: string;
  description: string;
  qty: string;
  amount: string;
  note: string;
  plans: string;
  estimate: string;
  field: string;
  basis: string;
};

export async function makeWord(
  project: string,
  sheet: string,
  period: string,
  rows: WordRow[],
  attachments: Attachment[],
  total: string,
) {
  const { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType } =
    await import('docx');
  const heading = (text: string) => new Paragraph({ heading: HeadingLevel.HEADING_2, text });
  const paragraph = (label: string, value: string) =>
    new Paragraph({
      spacing: { after: 100 },
      children: [
        new TextRun({ text: label, bold: true, color: '21496B' }),
        ...value.split(/\r?\n/).map((text, i) => new TextRun({ text, break: i ? 1 : 0 })),
      ],
    });
  const lines = rows.flatMap((row) => {
    const details = [
      ['Zuordnung: ', row.scope],
      ['Erläuterung: ', row.description],
      ['Grundlage: ', row.basis],
      ['Pläne: ', row.plans],
      ['Hinweis: ', row.note],
      ['Feldaufmaß: ', row.field],
      ['', row.estimate],
    ];
    return [
      heading(row.title),
      ...details.filter(([, v]) => v).map(([k, v]) => paragraph(k, v)),
      ...(row.qty ? [paragraph('Zuwachs: ', row.qty + '    Vrsl. netto: ' + row.amount)] : []),
    ];
  });
  const index = [['Eintrag', 'Anlage im ZIP'], ...attachments.map((a) => [a.title, a.path])];
  const table = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: index.map(
      (cells, i) =>
        new TableRow({
          tableHeader: !i,
          children: cells.map(
            (v, j) =>
              new TableCell({
                width: { size: j ? 70 : 30, type: WidthType.PERCENTAGE },
                children: [paragraph(i ? '' : v, i ? v : '')],
              }),
          ),
        }),
    ),
  });
  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({ heading: HeadingLevel.TITLE, text: 'Abrechnungszettel – ' + sheet }),
          paragraph('Bauvorhaben: ', project),
          paragraph('Zeitraum: ', period),
          paragraph('Vrsl. Gesamtbetrag netto: ', total),
          ...lines,
          ...(attachments.length ? [heading('Anlagenverzeichnis'), table] : []),
        ],
      },
    ],
  });
  return Packer.toBlob(doc);
}

export async function attachmentIndex(pdf: PDFDocument, attachments: Attachment[]) {
  if (!attachments.length) return;
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.1, 0.23, 0.33);
  const addPage = () => {
    const p = pdf.addPage([595.28, 841.89]);
    p.drawText('Anlagenverzeichnis – ZIP', { x: 40, y: 784, size: 19, font: bold, color: ink });
    return p;
  };
  let page = addPage(),
    y = 753,
    last = '';
  for (const a of attachments) {
    const parts: string[] = [];
    let line = '';
    for (const letter of safeText(a.path, font)) {
      if (font.widthOfTextAtSize(line + letter, 10) > 488) {
        parts.push(line);
        line = '';
      }
      line += letter;
    }
    parts.push(line);
    if (y < 65 + parts.length * 14 + (last === a.title ? 0 : 34)) {
      page = addPage();
      last = '';
      y = 753;
    }
    if (a.title !== last) {
      last = a.title;
      page.drawRectangle({ x: 40, y: y - 23, width: 515, height: 25, color: rgb(0.87, 0.93, 0.97) });
      let title = safeText(last, bold);
      if (bold.widthOfTextAtSize(title, 11) > 493) {
        while (bold.widthOfTextAtSize(title + '…', 11) > 493) title = title.slice(0, -1);
        title += '…';
      }
      page.drawText(title, { x: 49, y: y - 15, font: bold, size: 11, color: ink });
      y -= 40;
    }
    for (const text of parts) {
      page.drawText(text, { x: 52, y, size: 10, font, color: ink });
      y -= 14;
    }
    y -= 8;
  }
}
