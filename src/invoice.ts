import { getDocument } from 'pdfjs-dist';
import { db, uid, type AccountingEntry, type LVPosition } from './db';
import { amountForQuantity, parseQuantity } from './accountingAmounts';

export type Line = {
  oz: string;
  text: string;
  unit: string;
  quantity: number;
  price: number;
  cents: number;
  page: number;
};
export type Submission = {
  id: string;
  name: string;
  items: {
    id: string;
    oz: string;
    text: string;
    unit: string;
    price: number;
    quantity?: number;
    estimated?: boolean;
  }[];
};
export type FollowUp = { status: string; note: string; target?: string };
export type Invoice = {
  id: string;
  projectId: string;
  number: number;
  reference: string;
  date: string;
  filename: string;
  xml: Blob;
  rows: Line[];
  total: number;
  payable: number;
  net: number;
  source: string;
  submission?: Submission;
  actions: Record<string, FollowUp>;
  updated: number;
};
export const ozKey = (oz: string) =>
  oz
    .trim()
    .replace(/\.+$/, '')
    .split('.')
    .map((s) => s.replace(/^0+(?=\d)/, ''))
    .join('.')
    .toUpperCase();
export const isItem = (p: LVPosition) => p.rowType !== 'Titel' && p.rowType !== 'Untertitel';
export const isWork = (e: AccountingEntry) => !e.entryType || e.entryType === 'Leistung';
export const counts = (e: AccountingEntry) =>
  isWork(e) || (e.entryType === 'Nachreichung' && !!e.positionId && !e.extraPositionIds?.length);
export const qty = (n?: number) =>
  n === undefined ? '–' : n.toLocaleString('de-DE', { minimumFractionDigits: 3, maximumFractionDigits: 6 });
export const order = (a: Invoice, b: Invoice) => a.number - b.number;
export const invoiceList = (id: string) =>
  db.invoices
    .where('projectId')
    .equals(id)
    .toArray()
    .then((list) => list.sort(order));
export const decimal = (n: number) => Math.round(n * 1e8) / 1e8;
const norm = (u: string) =>
  u
    .toLowerCase()
    .replace(/²/g, '2')
    .replace(/³/g, '3')
    .replace(/\.$/, '')
    .replace(/^stck$/, 'st');
const money = (n: string) => {
  if (!/^-?\d+(\.\d+)?$/.test(n)) throw Error('Rechnungsbetrag fehlt oder ist ungültig.');
  return Math.round(Number(n) * 100);
};
const de = (s: string) => Number(s.replace(/\./g, '').replace(',', '.'));

async function parseLV(base64: string) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const task = getDocument({ data: bytes, isEvalSupported: false, useSystemFonts: true });
  const rows: Line[] = [];
  try {
    const doc = await task.promise;
    for (let page = 1; page <= doc.numPages; page++) {
      const sheet = await doc.getPage(page);
      const content = await sheet.getTextContent();
      const lines = new Map<number, { x: number; value: string }[]>();
      for (const item of content.items) {
        if (!('str' in item) || !item.str.trim()) continue;
        const y = Math.round(item.transform[5]);
        const line = lines.get(y) || [];
        line.push({ x: item.transform[4], value: item.str.trim() });
        lines.set(y, line);
      }
      sheet.cleanup();
      const text = [...lines]
        .sort(([a], [b]) => b - a)
        .map(([, parts]) =>
          parts
            .sort((a, b) => a.x - b.x)
            .map((p) => p.value)
            .join(' ')
            .replace(/\s+/g, ' '),
        );
      if (!text.some((l) => /Ordnungszahl.*Menge.*Gesamtbetrag/i.test(l))) continue;
      let oz = '',
        description = '';
      for (const line of text) {
        const id = line.match(/^(\d+(?:\.\d+){2,}[a-z]?)\.\s+(.+)/i);
        if (id) {
          if (oz) throw Error('Mengenzeile fehlt für ' + oz + ' auf Seite ' + page);
          oz = id[1];
          description = id[2].replace(/^\*+ Nachtragsposition zum Nachtrag \d+$/i, '');
          continue;
        }
        const match = line.match(/^(-?[\d.]+,\d{3})\s+(.+?)\s+(-?[\d.]+,\d{2,})\s+(-?[\d.]+,\d{2})$/);
        if (!match) {
          if (oz) description += ' ' + line;
          continue;
        }
        if (!oz) throw Error('Positionsnummer fehlt auf Seite ' + page);
        const quantity = de(match[1]),
          price = de(match[3]),
          cents = Math.round(de(match[4]) * 100);
        if (amountForQuantity(quantity, price) !== cents)
          throw Error('Menge × EP weicht vom Betrag ab, Pos. ' + oz);
        rows.push({ oz, text: description.trim(), unit: match[2], quantity, price, cents, page });
        oz = '';
      }
      if (oz) throw Error('Unvollständige Position ' + oz);
    }
    return rows;
  } finally {
    await task.destroy();
  }
}
export async function readInvoice(file: File, projectId: string): Promise<Invoice> {
  const xml = await file.text();
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const root = doc.documentElement;
  if (root.localName !== 'Invoice' || doc.querySelector('parsererror'))
    throw Error('Bitte eine gültige UBL-Rechnung als XML auswählen.');
  const val = (name: string, parent: Element = root) =>
    Array.from(parent.children)
      .find((n) => n.localName === name)
      ?.textContent?.trim() || '';
  const reference = val('ID'),
    date = val('IssueDate');
  const note = Array.from(root.children)
    .filter((n) => n.localName === 'Note')
    .map((n) => n.textContent)
    .join(' ');
  const number = Number(
    (note + ' ' + file.name).match(/(\d+)\s*\.?\s*(?:Abschlagsrechnung|AR\b)/i)?.[1] || 0,
  );
  const totals = Array.from(root.children).find((n) => n.localName === 'LegalMonetaryTotal');
  if (!reference || !date || !totals || val('DocumentCurrencyCode') !== 'EUR')
    throw Error('Rechnungsnummer, Datum oder EUR-Beträge fehlen.');
  const total = money(val('LineExtensionAmount', totals));
  const attachments = Array.from(doc.getElementsByTagNameNS('*', 'EmbeddedDocumentBinaryObject')).filter(
    (n) => n.getAttribute('mimeCode') === 'application/pdf',
  );
  const files = attachments.map((n) => ({
    name: n.getAttribute('filename') || 'Anlage.pdf',
    data: n.textContent || '',
  }));
  files.sort((a, b) => Number(/\bLV\b/i.test(b.name)) - Number(/\bLV\b/i.test(a.name)));
  let error = 'Kein lesbares kumuliertes Rechnungs-LV als PDF in der XML gefunden.';
  for (const pdf of files) {
    try {
      const rows = await parseLV(pdf.data);
      if (!rows.length) continue;
      if (new Set(rows.map((r) => ozKey(r.oz))).size !== rows.length)
        throw Error('Doppelte OZ im Rechnungs-LV. Bitte die Zuordnung prüfen.');
      if (rows.reduce((s, r) => s + r.cents, 0) !== total)
        throw Error('Summe der Positionen weicht vom XML-Gesamtstand ab. Import abgebrochen.');
      return {
        id: uid(),
        projectId,
        reference,
        number,
        date,
        filename: file.name,
        source: pdf.name,
        xml: file.slice(0, file.size, 'application/xml'),
        rows,
        total,
        net: money(val('TaxExclusiveAmount', totals)),
        payable: money(val('PayableAmount', totals)),
        actions: {},
        updated: Date.now(),
      };
    } catch (e) {
      error = String(e);
    }
  }
  throw Error(error);
}

export function submissionItems(entries: AccountingEntry[], positions: LVPosition[]) {
  const byId = new Map(positions.map((p) => [p.id, p]));
  return entries.filter(counts).flatMap((e) => {
    const p = byId.get(e.positionId);
    return p
      ? [
          {
            id: e.id,
            oz: p.oz,
            text: p.text,
            unit: p.unit,
            price: p.unitPrice,
            quantity: parseQuantity(e.quantityText),
            estimated: e.estimated,
          },
        ]
      : [];
  });
}
export function compare(current: Invoice, prior: Invoice | undefined, positions: LVPosition[]) {
  const now = new Map(current.rows.map((r) => [ozKey(r.oz), r]));
  const old = new Map(prior?.rows.map((r) => [ozKey(r.oz), r]));
  const lv = new Map<string, LVPosition>(),
    ambiguous = new Set<string>();
  for (const p of positions.filter((p) => isItem(p) && !p.archived)) {
    const key = ozKey(p.oz);
    if (lv.has(key)) ambiguous.add(key);
    lv.set(key, p);
  }
  const reported = new Map<string, Submission['items']>();
  for (const record of current.submission?.items || []) {
    const key = ozKey(record.oz);
    reported.set(key, [...(reported.get(key) || []), record]);
  }
  const keys = new Set([...now.keys(), ...old.keys(), ...reported.keys(), ...lv.keys()]);
  return [...keys]
    .sort((a, b) => a.localeCompare(b, 'de', { numeric: true }))
    .map((key) => {
      const row = now.get(key),
        before = old.get(key),
        contract = ambiguous.has(key) ? undefined : lv.get(key),
        items = reported.get(key) || [];
      const source = row || before || items[0] || lv.get(key)!;
      const unit = source.unit;
      const conflict =
        ambiguous.has(key) || [before, contract, ...items].some((r) => r && norm(r.unit) !== norm(unit));
      const price = row?.price ?? before?.price ?? items[0]?.price ?? contract?.unitPrice;
      const missing = !!before && !row;
      const netChange = prior && !missing ? (row?.cents || 0) - (before?.cents || 0) : undefined;
      const cumulative = row?.quantity ?? 0;
      const increase =
        prior && !conflict && !missing ? decimal(cumulative - (before?.quantity ?? 0)) : undefined;
      const reportedQty = items.some((i) => i.quantity === undefined)
        ? undefined
        : decimal(items.reduce((s, i) => s + (i.quantity || 0), 0));
      const linked = !!current.submission;
      const diff =
        linked && increase !== undefined && reportedQty !== undefined
          ? decimal(increase - reportedQty)
          : undefined;
      const amount = diff !== undefined && price !== undefined ? amountForQuantity(diff, price) : undefined;
      let status = 'Ohne Zuwachs';
      if (ambiguous.has(key)) status = 'OZ im LV mehrfach vorhanden';
      else if (!prior) status = 'Ausgangsstand';
      else if (conflict) status = 'Einheit prüfen';
      else if (missing) status = 'Position fehlt im LV der AR';
      else if (increase !== undefined && increase < 0) status = 'Rückrechnung';
      else if (!linked) status = 'Kein Zettel zugeordnet';
      else if (reportedQty === undefined) status = 'Menge offen';
      else if (!items.length && increase) status = 'Zusätzlich abgerechnet';
      else if (items.length && diff === 0) status = 'Übereinstimmung';
      else if (items.length && !increase) status = 'Nicht abgerechnet';
      else if (diff !== undefined && diff < 0) status = 'Mindermenge';
      else if (diff !== undefined && diff > 0) status = 'Mehrmenge';
      return {
        key,
        oz: source.oz,
        text: source.text,
        contract,
        unit,
        row,
        before,
        netChange,
        increase,
        price,
        reported: items.length ? reportedQty : undefined,
        items,
        diff,
        amount,
        status,
        cumulative,
        conflict,
        missing,
      };
    });
}
export type Comparison = ReturnType<typeof compare>[number];

export async function commitInvoice(next: Invoice, original?: Invoice) {
  if (!Number.isSafeInteger(next.number) || next.number < 1)
    throw Error('Gültige Nummer der Abschlagsrechnung eingeben.');
  await db.transaction('rw', db.invoices, async () => {
    const existing = await invoiceList(next.projectId);
    if (original && existing.find((i) => i.id === next.id)?.updated !== original.updated)
      throw Error('Rechnung wurde zwischenzeitlich geändert. Bitte neu laden.');
    for (const other of existing) {
      if (original && other.id === original.id) continue;
      if (other.number === next.number || other.reference === next.reference)
        throw Error('Diese AR oder Rechnungsnummer ist bereits vorhanden.');
      if (next.submission && other.submission?.id === next.submission.id)
        throw Error('Dieser Zettel ist bereits der ' + other.number + '. AR zugeordnet.');
    }
    await db.invoices.put({ ...next, updated: Math.max(Date.now(), (original?.updated || 0) + 1) });
  });
}
