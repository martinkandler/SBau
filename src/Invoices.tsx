import { useEffect, useMemo, useState } from 'react';
import { db, uid, type AccountingEntry, type AccountingSheet, type LVPosition } from './db';
import {
  commitInvoice,
  compare,
  decimal,
  invoiceList,
  ozKey,
  qty,
  readInvoice,
  submissionItems,
  type Comparison,
  type Invoice,
  type Submission,
} from './invoice';
import { formatAmount } from './accountingAmounts';
import { confirmDialog, showError, notify } from './dialogs';
import { downloadBlob, projectExportName } from './pdfExport';
import { useLoadingIndicator } from './LoadingIndicator';
import GuardedDialog from './GuardedDialog';

type Props = {
  projectId: string;
  positions: LVPosition[];
  entries: AccountingEntry[];
  sheets: AccountingSheet[];
  reload: () => Promise<void>;
  shortName?: string;
};
const cash = (amount?: number) => (amount === undefined ? '–' : formatAmount(amount));
const date = (v: string) => v.split('-').reverse().join('.');
const states = [
  'Offen',
  'Mit Abrechner zu klären',
  'Zum Übertrag vorgemerkt',
  'Übertragen',
  'Abweichung akzeptiert',
  'Erledigt',
];
const pageSize = 50;

export default function Invoices({ projectId, positions, entries, sheets, reload, shortName }: Props) {
  const [list, setList] = useState<Invoice[]>([]);
  const [chosen, setChosen] = useState('');
  const [preview, setPreview] = useState<Invoice>();
  const [projectLabel, setProjectLabel] = useState('');
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<'Abgleich' | 'LV-Stand' | 'Verlauf'>('LV-Stand');
  const [search, setSearch] = useState(''),
    [filter, setFilter] = useState(''),
    [limit, setLimit] = useState(pageSize);
  const [link, setLink] = useState<Submission>();
  const [detail, setDetail] = useState<Comparison>();
  const [baseline, setBaseline] = useState('');
  useLoadingIndicator(busy);
  useEffect(() => {
    let alive = true;
    invoiceList(projectId)
      .then((items) => {
        if (alive) setList(items);
      })
      .catch((e) => showError(String(e)));
    return () => {
      alive = false;
    };
  }, [projectId]);
  const current = list.find((a) => a.id === chosen) || list.at(-1);
  const earlier = list.filter((a) => current && a.number < current.number);
  const prior = earlier.find((a) => a.id === baseline) || earlier.at(-1);
  const rows = useMemo(
    () => (current ? compare(current, prior, positions) : []),
    [current, prior, positions],
  );
  const reset = () => {
    setFilter('');
    setSearch('');
    setLimit(pageSize);
    setBaseline('');
  };
  const select = (id: string) => {
    setChosen(id);
    reset();
  };
  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } catch (error) {
      showError(String(error));
    } finally {
      setBusy(false);
    }
  };
  const reloadList = async () => setList(await invoiceList(projectId));
  const save = async (next: Invoice, original?: Invoice) => {
    await commitInvoice(next, original);
    await reloadList();
  };
  const importFile = async (file: File) => {
    const data = await readInvoice(file, projectId);
    const project = await db.projects.get(projectId);
    setProjectLabel([project?.name, project?.costCenter].filter(Boolean).join(' · '));
    if (list.some((x) => x.reference === data.reference))
      throw Error('Rechnung ' + data.reference + ' wurde bereits importiert.');
    setPreview(data);
  };
  const chooseSheet = (id: string) => {
    const sheet = sheets.find((s) => s.id === id);
    setLink({
      id,
      name: sheet?.name || '',
      items: submissionItems(
        entries.filter((e) => e.sheetId === id && e.status !== 'Zurückgestellt'),
        positions,
      ),
    });
  };
  const candidates = link
    ? submissionItems(
        entries.filter((e) => e.sheetId === link.id),
        positions,
      )
    : [];
  const searchKey = search.trim().toLowerCase();
  const comparing = mode === 'Abgleich' && !!prior;
  const consecutive = !!current && !!prior && current.number === prior.number + 1;
  const relevant = comparing ? rows.filter((r) => r.increase !== 0 || r.items.length || r.netChange) : rows;
  const filtered = relevant.filter(
    (r) =>
      (!filter ||
        (filter === 'invoice' && !!r.row) ||
        (filter === 'unlinked' && !!r.row && !r.contract) ||
        (filter === 'contractOnly' && !!r.contract && !r.row) ||
        r.status === filter ||
        (filter === 'offen' &&
          r.status !== 'Übereinstimmung' &&
          !['Abweichung akzeptiert', 'Erledigt', 'Übertragen'].includes(
            current?.actions[r.key]?.status || '',
          ))) &&
      (r.oz + ' ' + r.text).toLowerCase().includes(searchKey),
  );
  const unmatched = preview ? compare(preview, undefined, positions).filter((r) => r.row && !r.contract) : [];
  return (
    <div className="ar">
      <div className="ar-top">
        <div>
          <h2>Abschlagsrechnungen</h2>
          <p>
            Die erste AR liefert den kumulierten Ausgangsstand. Jede weitere ermöglicht den Mengenvergleich.
          </p>
          <small>UBL-XML mit eingebettetem Rechnungs-LV als PDF</small>
        </div>
        <label className="primary accounting-upload">
          XML importieren
          <input
            hidden
            type="file"
            accept=".xml,application/xml,text/xml"
            disabled={busy}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void run(() => importFile(f));
            }}
          />
        </label>
      </div>
      {preview && (
        <GuardedDialog disabled={busy} onDiscard={() => setPreview(undefined)}>
          {(close) => (
            <div role="dialog" aria-label="Rechnung übernehmen" className="modal">
              <h2>Import prüfen</h2>
              <p>Projekt · {projectLabel}</p>
              <p>
                {preview.reference} vom {date(preview.date)} · {preview.source}
              </p>
              <label>
                Nummer der Abschlagsrechnung
                <input
                  type="number"
                  min="1"
                  value={preview.number || ''}
                  onChange={(e) => setPreview({ ...preview, number: Number(e.target.value) })}
                />
              </label>
              <p>
                {preview.rows.length} Positionen · {cash(preview.total)} netto kumuliert
              </p>
              <p>
                Rechnungsbetrag netto {cash(preview.net)} · Zahlbetrag laut XML {cash(preview.payable)}
              </p>
              {unmatched.length > preview.rows.length / 2 && (
                <p role="alert" className="ar-alert">
                  Die meisten Positionen haben keine eindeutige OZ im Projekt-LV. Bitte Projekt und
                  Kostenstelle vor der Übernahme prüfen.
                </p>
              )}
              {unmatched.length > 0 && (
                <details>
                  <summary>{unmatched.length} Positionen ohne Zuordnung zum Projekt-LV</summary>
                  <p>{unmatched.map((r) => r.oz).join(', ')}</p>
                </details>
              )}
              {list.some((i) => i.number === preview.number) && (
                <p role="alert">Diese Abschlagsrechnung ist bereits vorhanden.</p>
              )}
              <div className="modal-actions">
                <button onClick={close}>Abbrechen</button>
                <button
                  className="primary"
                  disabled={busy || !preview.number || list.some((i) => i.number === preview.number)}
                  onClick={() =>
                    void run(async () => {
                      await save(preview);
                      select(preview.id);
                      setPreview(undefined);
                      setMode('LV-Stand');
                      notify('Abschlagsrechnung gespeichert.');
                    })
                  }
                >
                  AR übernehmen
                </button>
              </div>
            </div>
          )}
        </GuardedDialog>
      )}
      {current && (
        <>
          <div className="ar-controls">
            <label>
              Rechnung
              <select value={current.id} onChange={(e) => select(e.target.value)}>
                {[...list].reverse().map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.number}. AR vom {date(i.date)} · {i.reference}
                  </option>
                ))}
              </select>
            </label>
            {prior && (
              <label>
                Vergleich mit
                <select
                  value={prior.id}
                  onChange={(e) => {
                    setBaseline(e.target.value);
                    setFilter('');
                  }}
                >
                  {earlier.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.number}. AR
                    </option>
                  ))}
                </select>
              </label>
            )}
            <button onClick={() => downloadBlob(current.xml, projectExportName(current.filename, shortName))}>
              Original-XML
            </button>
            <button
              className="danger"
              onClick={() =>
                void run(async () => {
                  if (
                    !(await confirmDialog(
                      current.number +
                        '. AR mit Zuordnung und Vermerken löschen? Der Vergleich wird neu berechnet.',
                    ))
                  )
                    return;
                  await db.invoices.delete(current.id);
                  await reloadList();
                  select('');
                  setMode('LV-Stand');
                })
              }
            >
              AR löschen
            </button>
          </div>
          <div className="ar-numbers">
            <div>
              Gesamt netto<strong>{cash(current.total)}</strong>
            </div>
            <div>
              {prior ? 'Zuwachs seit AR ' + prior.number : 'Erster Stand'}
              <strong>{prior ? cash(current.total - prior.total) : 'Ausgangsstand'}</strong>
            </div>
            <div>
              Diese Rechnung netto<strong>{cash(current.net)}</strong>
            </div>
            <div>
              Zahlbetrag laut XML<strong>{cash(current.payable)}</strong>
            </div>
          </div>
          <div className="ar-controls">
            {(['LV-Stand', 'Abgleich', 'Verlauf'] as const).map((v) => (
              <button
                key={v}
                className={mode === v ? 'primary' : ''}
                onClick={() => {
                  setMode(v);
                  setFilter('');
                  setLimit(pageSize);
                }}
              >
                {v}
              </button>
            ))}
          </div>
          {mode === 'Verlauf' ? (
            <div className="ar-scroll">
              <table>
                <thead>
                  <tr>
                    <th>AR</th>
                    <th>Datum</th>
                    <th>Rechnungsnummer</th>
                    <th>Kumuliert netto</th>
                    <th>Zuwachs netto</th>
                    <th>Zuarbeit</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((a, i) => (
                    <tr key={a.id}>
                      <td>
                        <button
                          onClick={() => {
                            select(a.id);
                            setMode('LV-Stand');
                          }}
                        >
                          {a.number}. AR
                        </button>
                      </td>
                      <td>{date(a.date)}</td>
                      <td>{a.reference}</td>
                      <td>{cash(a.total)}</td>
                      <td>{i ? cash(a.total - list[i - 1].total) : 'Ausgangsstand'}</td>
                      <td>{a.submission?.name || '–'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <>
              {prior && current.number - prior.number > 1 && (
                <p className="ar-alert">
                  Der Zuwachs umfasst AR {prior.number + 1} bis {current.number}. Bei der Zuordnung muss der
                  Zettel den gesamten Zeitraum abdecken. Der Mengenübertrag ist nur für direkt
                  aufeinanderfolgende Rechnungen verfügbar.
                </p>
              )}
              {comparing && (
                <p>
                  Der Vergleich zeigt die in Rechnung gestellten Mengen. Ob die Bauüberwachung eine Position
                  gekürzt oder zurückgestellt hat, muss separat geklärt werden.
                </p>
              )}
              {mode === 'Abgleich' && (
                <div className="ar-controls">
                  {prior ? (
                    <>
                      <button onClick={() => setLink(current.submission || { id: '', name: '', items: [] })}>
                        {current.submission ? 'Zuarbeit ändern' : 'Zettel zuordnen'}
                      </button>
                      <span>
                        {current.submission
                          ? current.submission.name + ' · ' + current.submission.items.length + ' Einträge'
                          : 'Für den Vergleich die übergebenen Leistungen auswählen.'}
                      </span>
                    </>
                  ) : (
                    <p>Für den Abgleich fehlt eine frühere AR. Die Tabelle zeigt den Ausgangsstand.</p>
                  )}
                </div>
              )}
              <div className="ar-controls">
                <input
                  type="search"
                  aria-label="Rechnungsposition suchen"
                  placeholder="OZ oder Leistung suchen"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setLimit(pageSize);
                  }}
                />
                {comparing && (
                  <select
                    aria-label="Abweichungen filtern"
                    value={filter}
                    onChange={(e) => {
                      setFilter(e.target.value);
                      setLimit(pageSize);
                    }}
                  >
                    <option value="">Alle Ergebnisse</option>
                    <option value="offen">Offene Abweichungen</option>
                    {[...new Set(relevant.map((r) => r.status))].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                )}
                {!comparing && (
                  <select
                    aria-label="Positionsumfang"
                    value={filter}
                    onChange={(e) => {
                      setFilter(e.target.value);
                      setLimit(pageSize);
                    }}
                  >
                    <option value="">Projekt-LV und Rechnung</option>
                    <option value="invoice">Rechnungspositionen ({current.rows.length})</option>
                    <option value="unlinked">Rechnungspositionen ohne LV-Zuordnung</option>
                    <option value="contractOnly">LV-Positionen ohne Rechnungszeile</option>
                  </select>
                )}
                <span>{filtered.length} Positionen</span>
              </div>
              <div className="ar-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Position und Leistung</th>
                      <th>ME</th>
                      {comparing ? (
                        <>
                          <th>Zuarbeit</th>
                          <th>Zuwachs AR</th>
                          <th>Differenz</th>
                          <th>Differenz netto¹</th>
                          <th>Ergebnis</th>
                        </>
                      ) : (
                        <>
                          <th>LV-Menge</th>
                          <th>Abgerechnet</th>
                          <th>Restmenge</th>
                          <th>Stand</th>
                          <th>Zuwachs</th>
                          <th>EP netto</th>
                          <th>Gesamt netto</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.slice(0, limit).map((r) => {
                      const target = r.contract?.contractQty;
                      const action = current.actions[r.key];
                      return (
                        <tr key={r.key}>
                          <td>
                            <button className="ar-link" onClick={() => setDetail(r)}>
                              <b>{r.oz}</b> {r.text}
                            </button>
                          </td>
                          <td>{r.unit}</td>
                          {comparing ? (
                            <>
                              <td>
                                {r.items.some((i) => i.estimated) ? '≈ ' : ''}
                                {qty(r.reported)}
                              </td>
                              <td>{qty(r.increase)}</td>
                              <td>{qty(r.diff)}</td>
                              <td>{cash(r.amount)}</td>
                              <td>
                                <span className="ar-status" data-status={r.status}>
                                  {r.status}
                                </span>
                                {action && <small>{action.status}</small>}
                              </td>
                            </>
                          ) : (
                            <>
                              <td>{qty(target)}</td>
                              <td>{qty(r.row?.quantity)}</td>
                              <td>
                                {target === undefined || r.conflict || r.missing
                                  ? '–'
                                  : qty(target - r.cumulative)}
                              </td>
                              <td>
                                {target && !r.conflict && !r.missing
                                  ? ((r.cumulative / target) * 100).toLocaleString('de-DE', {
                                      maximumFractionDigits: 1,
                                    }) + ' %'
                                  : '–'}
                              </td>
                              <td>
                                {r.conflict
                                  ? r.status.startsWith('OZ')
                                    ? 'OZ prüfen'
                                    : 'ME prüfen'
                                  : qty(r.increase)}
                              </td>
                              <td>{cash(r.price === undefined ? undefined : Math.round(r.price * 100))}</td>
                              <td>{cash(r.row?.cents)}</td>
                            </>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {limit < filtered.length && (
                <button onClick={() => setLimit(limit + pageSize)}>Weitere Positionen</button>
              )}
              <p>
                {comparing
                  ? '¹ Zuwachs abzüglich Zuarbeit, bewertet zum aktuellen EP. Ohne Rechnungsposition gilt der letzte bekannte EP.'
                  : 'Negative Restmengen zeigen Mehrmengen. „–“ steht für fehlende Angaben.'}{' '}
                Position für Verlauf und Vermerke öffnen.
              </p>
            </>
          )}
          {link && (
            <GuardedDialog value={link} onDiscard={() => setLink(undefined)}>
              {(close) => (
                <div role="dialog" aria-label="Zuarbeit zuordnen" className="modal">
                  <h2>Zuarbeit zur {current.number}. AR</h2>
                  <label>
                    Abrechnungszettel
                    <select value={link.id} onChange={(e) => chooseSheet(e.target.value)}>
                      <option value="">Zuordnung aufheben</option>
                      {sheets.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  {link.id && (
                    <>
                      <p>
                        Wähle die tatsächlich übergebenen Mengen. Die App speichert diese Auswahl als festen
                        Stand. Hinweise und Sammelaufmaße bleiben ohne Mengenansatz.
                      </p>
                      <button onClick={() => chooseSheet(link.id)}>Zettel neu einlesen</button>
                      <div className="ar-picks">
                        {[
                          ...link.items,
                          ...candidates.filter((c) => !link.items.some((i) => i.id === c.id)),
                        ].map((item) => (
                          <label key={item.id}>
                            <input
                              type="checkbox"
                              checked={link.items.some((i) => i.id === item.id)}
                              onChange={(e) =>
                                setLink({
                                  ...link,
                                  items: e.target.checked
                                    ? [...link.items, item]
                                    : link.items.filter((i) => i.id !== item.id),
                                })
                              }
                            />
                            {item.oz} · {qty(item.quantity)} {item.unit} ·{' '}
                            {entries.find((e) => e.id === item.id)?.description || item.text}
                          </label>
                        ))}
                      </div>
                    </>
                  )}
                  <div className="modal-actions">
                    <button onClick={close}>Abbrechen</button>
                    <button
                      disabled={busy}
                      className="primary"
                      onClick={() =>
                        void run(async () => {
                          await save({ ...current, submission: link.id ? link : undefined }, current);
                          setLink(undefined);
                          setFilter('');
                        })
                      }
                    >
                      Zuordnung speichern
                    </button>
                  </div>
                </div>
              )}
            </GuardedDialog>
          )}
          {detail && (
            <LineHistory
              consecutive={consecutive}
              row={detail}
              current={current}
              list={list}
              sheets={sheets}
              close={() => setDetail(undefined)}
              onSave={async (status, note, target) => {
                await db.transaction(
                  'rw',
                  db.invoices,
                  db.accountingEntries,
                  db.accountingSheets,
                  db.lvPositions,
                  async () => {
                    const previous = current.actions[detail.key];
                    if (target) {
                      const sheet = await db.accountingSheets.get(target);
                      if (
                        !sheet ||
                        sheet.projectId !== projectId ||
                        sheet.status === 'Abgeschlossen' ||
                        previous?.target
                      )
                        throw Error('Übertrag nicht mehr verfügbar.');
                      const missing = decimal(-(detail.diff || 0));
                      const position = detail.contract;
                      if (!position || missing <= 0 || !(await db.lvPositions.get(position.id)))
                        throw Error('Bitte gültige LV-Zuordnung und Restmenge prüfen.');
                      const now = Date.now();
                      await db.accountingEntries.add({
                        id: uid(),
                        projectId,
                        sheetId: target,
                        positionId: position.id,
                        partIds: [],
                        date: sheet.from,
                        description: 'Offene Menge aus ' + current.number + '. AR – ' + detail.text,
                        basis: 'open',
                        quantityText: String(missing).replace('.', ','),
                        formula: '',
                        planId: '',
                        documentIds: [],
                        photoIds: [],
                        note,
                        status: 'Erfasst',
                        created: now,
                        updated: now,
                      });
                    }
                    await commitInvoice(
                      {
                        ...current,
                        actions: {
                          ...current.actions,
                          [detail.key]: {
                            status: target ? 'Übertragen' : status,
                            note,
                            target: target || previous?.target,
                          },
                        },
                      },
                      current,
                    );
                  },
                );
                await reloadList();
                await reload();
                setDetail(undefined);
              }}
            />
          )}
        </>
      )}
    </div>
  );
}

function LineHistory({
  consecutive,
  row,
  current,
  list,
  sheets,
  close,
  onSave,
}: {
  consecutive: boolean;
  row: Comparison;
  current: Invoice;
  list: Invoice[];
  sheets: AccountingSheet[];
  close: () => void;
  onSave: (status: string, note: string, target: string) => Promise<void>;
}) {
  const action = current.actions[row.key];
  const [status, setStatus] = useState(action?.status || states[0]),
    [note, setNote] = useState(action?.note || ''),
    [target, setTarget] = useState('');
  const [saving, setSaving] = useState(false);
  const history = list.map((i) => i.rows.find((r) => ozKey(r.oz) === row.key));
  const maximum = Math.max(1, ...history.map((r) => Math.abs(r?.quantity || 0)));
  return (
    <GuardedDialog value={{ status, note, target }} disabled={saving} onDiscard={close}>
      {(dismiss) => (
        <div role="dialog" aria-label="Positionsverlauf" className="modal ar-history">
          <h2>
            {row.oz} · {row.text}
          </h2>
          <p>
            {row.contract
              ? 'Vertragsmenge ' + qty(row.contract.contractQty) + ' ' + row.contract.unit
              : 'Keine Zuordnung zum Projekt-LV'}
          </p>
          <div className="ar-scroll">
            <table>
              <thead>
                <tr>
                  <th>AR</th>
                  <th>Mengenverlauf</th>
                  <th>Zuwachs</th>
                  <th>Netto kumuliert</th>
                  <th>Zettel</th>
                </tr>
              </thead>
              <tbody>
                {list.map((a, i) => {
                  const line = history[i],
                    prev = history[i - 1];
                  return (
                    <tr key={a.id}>
                      <td>{a.number}.</td>
                      <td>
                        {qty(line?.quantity)} {line?.unit}
                        <progress value={Math.abs(line?.quantity || 0)} max={maximum} />
                      </td>
                      <td>
                        {i && line && (!prev || prev.unit === line.unit)
                          ? qty(line.quantity - (prev?.quantity || 0))
                          : '–'}
                      </td>
                      <td>{cash(line?.cents)}</td>
                      <td>
                        {a.submission?.items.some((item) => ozKey(item.oz) === row.key)
                          ? a.submission.name
                          : '–'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <h3>
            {current.number}. AR · {row.status}
          </h3>
          {row.items.map((i) => (
            <p key={i.id}>
              Zuarbeit · {qty(i.quantity)} {i.unit}
              {i.estimated ? ' · Schätzung' : ''}
            </p>
          ))}
          {row.row && (
            <p>
              {current.source}, Seite {row.row.page}
            </p>
          )}
          <label>
            Bearbeitung
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              {states
                .filter((v) => v !== 'Übertragen' || action?.target)
                .map((v) => (
                  <option key={v}>{v}</option>
                ))}
            </select>
          </label>
          <label>
            Vermerk
            <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          {action?.target ? (
            <p>Übertragen an {sheets.find((s) => s.id === action.target)?.name || 'früheren Zettel'}</p>
          ) : (
            consecutive &&
            row.contract &&
            row.diff !== undefined &&
            row.diff < 0 &&
            row.items.length > 0 &&
            row.increase !== undefined &&
            row.increase >= 0 &&
            row.status !== 'Position fehlt im LV der AR' && (
              <label>
                Offene Menge von {qty(-row.diff)} {row.unit} übernehmen
                <select value={target} onChange={(e) => setTarget(e.target.value)}>
                  <option value="">Kein Übertrag</option>
                  {sheets
                    .filter((s) => s.id !== current.submission?.id && s.status !== 'Abgeschlossen')
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                </select>
              </label>
            )
          )}
          <div className="modal-actions">
            <button onClick={dismiss}>Schließen</button>
            <button
              className="primary"
              disabled={saving}
              onClick={async () => {
                setSaving(true);
                try {
                  await onSave(status, note, target);
                } catch (e) {
                  showError(String(e));
                } finally {
                  setSaving(false);
                }
              }}
            >
              {target ? 'Menge übertragen' : 'Vermerk speichern'}
            </button>
          </div>
        </div>
      )}
    </GuardedDialog>
  );
}
