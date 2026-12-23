import { useEffect, useState } from 'react';
import { liveQuery } from 'dexie';
import { db, type Part } from './db';
import { invoiceList, isItem, ozKey, qty } from './invoice';
import { notify, showError } from './dialogs';
import GuardedDialog from './GuardedDialog';
import { formatAmount, entryAmount } from './accountingAmounts';

async function readPart(part: Part) {
  const find = { projectId: part.projectId };
  const [positions, parts, entries, sheets, buildings, invoices] = await Promise.all([
    db.lvPositions.where(find).toArray(),
    db.parts.where(find).toArray(),
    db.accountingEntries.where(find).toArray(),
    db.accountingSheets.where(find).toArray(),
    db.buildings.where(find).toArray(),
    invoiceList(part.projectId),
  ]);
  const byBuilding = (p: Part) => buildings.find((b) => b.id === p.buildingId)?.name || p.building || '';
  return {
    positions: positions.filter(isItem).sort((a, b) => a.oz.localeCompare(b.oz, 'de', { numeric: true })),
    entries: entries.filter((e) => e.partIds.includes(part.id)),
    sheets,
    invoice: invoices.at(-1),
    ids: parts.find((p) => p.id === part.id)?.lvIds || [],
    targets: parts
      .filter((p) => p.id !== part.id)
      .map((p) => ({ id: p.id, name: [byBuilding(p), p.name].filter(Boolean).join(' – ') }))
      .sort((a, b) => a.name.localeCompare(b.name, 'de', { numeric: true })),
  };
}

export default function PartLV({ part, onChanged }: { part: Part; onChanged: () => Promise<void> }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof readPart>>>();
  const [edit, setEdit] = useState<'choose' | 'copy'>();
  const [checked, setChecked] = useState<string[]>([]),
    [query, setQuery] = useState(''),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    const sub = liveQuery(() => readPart(part)).subscribe({
      next: setData,
      error: (e) => showError(String(e)),
    });
    return () => sub.unsubscribe();
  }, [part.id]);
  if (!data) return <p>Lädt …</p>;
  const { positions, entries, sheets, invoice, ids, targets } = data;
  const linked = positions.filter((p) => ids.includes(p.id));
  const options =
    edit === 'copy'
      ? targets
      : positions
          .filter((p) => !p.archived || ids.includes(p.id))
          .map((p) => ({ id: p.id, name: p.oz + ' – ' + p.text + (p.archived ? ' (archiviert)' : '') }));
  const matches = options.filter((p) => p.name.toLowerCase().includes(query.toLowerCase()));
  const start = (v: 'choose' | 'copy') => {
    setQuery('');
    setChecked(v === 'choose' ? ids : []);
    setEdit(v);
  };
  async function save() {
    setBusy(true);
    try {
      await db.transaction('rw', db.parts, async () => {
        const source = await db.parts.get(part.id);
        if (!source || JSON.stringify(source.lvIds || []) !== JSON.stringify(ids))
          throw Error('Zuordnung wurde geändert. Bitte nochmals öffnen.');
        for (const id of edit === 'choose' ? [part.id] : checked) {
          const target = await db.parts.get(id);
          if (!target || target.projectId !== part.projectId) throw Error('Bauteil nicht mehr verfügbar.');
          const lvIds =
            edit === 'choose'
              ? checked
              : Array.from(
                  new Set([...(target.lvIds || []), ...linked.filter((p) => !p.archived).map((p) => p.id)]),
                );
          await db.parts.update(id, { lvIds, updated: Date.now() });
        }
      });
      await onChanged();
      setEdit(undefined);
      notify('LV-Zuordnung gespeichert.');
    } catch (e) {
      showError(String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="dossier-content">
      <div className="ar-controls">
        <button className="primary" onClick={() => start('choose')}>
          LV-Positionen zuordnen
        </button>
        <button disabled={!linked.some((p) => !p.archived) || !targets.length} onClick={() => start('copy')}>
          Auf weitere Bauteile übertragen
        </button>
      </div>
      {linked.map((p) => {
        const line = invoice?.rows.find((r) => ozKey(r.oz) === ozKey(p.oz));
        return (
          <div className="lv-assigned" key={p.id}>
            <strong>
              {p.oz} – {p.text}
            </strong>
            <small>
              Vertragsmenge {qty(p.contractQty)} {p.unit}
              {p.archived ? ' · archiviert' : ''}
              {line &&
                ' · Projekt gesamt bis AR ' + invoice?.number + ': ' + qty(line.quantity) + ' ' + line.unit}
            </small>
          </div>
        );
      })}
      <h4>Erfasste Leistungen am Bauteil</h4>
      {!entries.length && <p>Noch keine Einträge.</p>}
      {entries.map((e) => {
        const p = positions.find((item) => item.id === e.positionId),
          amount = entryAmount(e, p);
        return (
          <div key={e.id} className="lv-assigned">
            <strong>
              {sheets.find((s) => s.id === e.sheetId)?.name} · {p?.oz || e.entryType}
            </strong>
            <span>{e.description || p?.text}</span>
            <small>
              {e.quantityText} {e.quantityText && p?.unit}
              {amount !== undefined ? ' · vrsl. ' + formatAmount(amount) : ''}
              {e.partIds.length > 1 ? ' · gemeinsam mit weiteren Bauteilen' : ''}
            </small>
          </div>
        );
      })}
      {edit && (
        <GuardedDialog value={checked} disabled={busy} onDiscard={() => setEdit(undefined)}>
          {(close) => (
            <div role="dialog" className="modal">
              <h2>{edit === 'copy' ? 'LV-Zuordnung ergänzen' : 'LV-Positionen zuordnen'}</h2>
              <p>
                {part.name} · {checked.length} ausgewählt
              </p>
              <input
                type="search"
                aria-label="Zuordnung durchsuchen"
                placeholder={edit === 'copy' ? 'Bauwerk oder Bauteil' : 'OZ oder Leistung'}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <div className="ar-picks">
                {matches.map((item) => (
                  <label key={item.id}>
                    <input
                      type="checkbox"
                      checked={checked.includes(item.id)}
                      onChange={(e) =>
                        setChecked(
                          e.target.checked ? [...checked, item.id] : checked.filter((id) => id !== item.id),
                        )
                      }
                    />
                    {item.name}
                  </label>
                ))}
                {!matches.length && <p>Keine passenden Einträge gefunden.</p>}
              </div>
              <div className="modal-actions">
                <button onClick={close}>Abbrechen</button>
                <button
                  className="primary"
                  disabled={busy || (edit === 'copy' && !checked.length)}
                  onClick={() => void save()}
                >
                  Speichern
                </button>
              </div>
            </div>
          )}
        </GuardedDialog>
      )}
    </div>
  );
}
