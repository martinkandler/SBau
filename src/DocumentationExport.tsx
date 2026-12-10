import {projectExportName} from './pdfExport';
import {useLoadingIndicator} from './LoadingIndicator';
import {photoBuildingIds,photoPartIds} from './photoLinks';
import AreaHeading from './AreaHeading';
import {documentBuildingIds} from './documentLinks';
import {notify} from './dialogs';

import { useEffect, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import {
  db,
  type Project,
  type Building,
  type Part,
  type Photo,
  type ConstructionDocument
} from './db';
import {
  newA4Page,
  exportA4Canvases,
  drawContained,
  originalPdfPages,
  PAGE_WIDTH
} from './printLayout';

const ink = '#172c40';

function textPage(title: string, lines: string[]) {
  const { canvas, ctx } = newA4Page();

  ctx.fillStyle = ink;
  ctx.font = 'bold 40px Arial';
  ctx.fillText(title, 64, 270, PAGE_WIDTH - 128);

  ctx.font = '23px Arial';

  let y = 335;

  for (const line of lines) {
    if (y > 1570) break;

    ctx.fillText(
      line.slice(0, 90),
      64,
      y,
      PAGE_WIDTH - 128
    );

    y += 43;
  }

  return canvas;
}

async function imagePage(blob: Blob, caption: string) {
  const { canvas, ctx } = newA4Page();
  const url = URL.createObjectURL(blob);

  try {
    const img = new Image();
    img.src = url;

    await img.decode();

    drawContained(
      ctx,
      img,
      img.naturalWidth,
      img.naturalHeight,
      250,
      1510
    );
  } finally {
    URL.revokeObjectURL(url);
  }

  ctx.fillStyle = ink;
  ctx.font = '22px Arial';

  ctx.fillText(
    caption.slice(0, 90),
    64,
    1590,
    PAGE_WIDTH - 128
  );

  return canvas;
}

async function documentPages(doc: ConstructionDocument) {
  const blob = doc.original;

  if (
    doc.mime === 'application/pdf' ||
    doc.name.toLowerCase().endsWith('.pdf')
  ) {
    return originalPdfPages(blob);
  }

  if (doc.mime.startsWith('image/')) {
    return [await imagePage(blob, doc.name)];
  }

  return [
    textPage('Anlage: ' + doc.name, [
      'Originaldatei ist kein direkt druckbares PDF oder Bild.',
      'Dateityp: ' + doc.mime,
      'Bitte Originaldatei separat aufbewahren.'
    ])
  ];
}

export default function DocumentationExport({
  project,
  buildings,
  parts
}: {
  project: Project;
  buildings: Building[];
  parts: Part[];
}) {
  const [scope, setScope] = useState('project');
  const [target, setTarget] = useState('');
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [documents, setDocuments] = useState<
    ConstructionDocument[]
  >([]);
  const [busy, setBusy] = useState(false);
  useLoadingIndicator(busy);

  useEffect(() => {
    Promise.all([
      db.photos
        .where('projectId')
        .equals(project.id)
        .toArray(),

      db.documents
        .where('projectId')
        .equals(project.id)
        .toArray()
    ]).then(([p, d]) => {
      setPhotos(p);
      setDocuments(d);
    });
  }, [project.id]);

  const selectedParts =
    scope === 'part'
      ? parts.filter(p => p.id === target)
      : scope === 'building'
        ? parts.filter(p => p.buildingId === target)
        : parts;

  const selectedBuildingIds =
    scope === 'building'
      ? [target]
      : scope === 'part'
        ? [parts.find(p => p.id === target)?.buildingId || '']
        : buildings.map(b => b.id);

  const chosenPhotos=photos.filter(photo=>scope==='project'||
    selectedParts.some(part=>photoPartIds(photo).includes(part.id))||
    (scope==='building'&&photoBuildingIds(photo,parts).some(id=>selectedBuildingIds.includes(id))));

  const chosenDocs = documents.filter(
    d =>
      scope === 'project' || selectedParts.some(
        p =>
          d.partId === p.id ||
          d.partIds?.includes(p.id)
      ) ||
      (
        scope !== 'part' &&
        documentBuildingIds(d).some(id=>selectedBuildingIds.includes(id))
      )
  );

  const exportPdf = async () => {
    if (busy) return;

    setBusy(true);

    try {
      const name =
        scope === 'project'
          ? project.name
          : scope === 'building'
            ? buildings.find(b => b.id === target)?.name ||
              'Bauwerk'
            : parts.find(p => p.id === target)?.name ||
              'Bauteil';

      const pages: HTMLCanvasElement[] = [];

      pages.push(
        textPage('Bauakte – ' + name, [
          project.name,
          'Sächsische Bau GmbH',
          `Erstellt: ${new Date().toLocaleDateString('de-DE')}`,
          `${selectedParts.length} Bauteile · ${chosenPhotos.length} Fotos · ${chosenDocs.length} Dokumente`
        ])
      );

      const toc = [
        '1. Bauteilübersicht',
        '2. Fotodokumentation',
        '3. Qualitätsnachweise',
        ...selectedParts.map(
          p =>
            '    ' +
            (p.shortName || p.number || '') +
            ' ' +
            p.name
        )
      ];

      for (let i = 0; i < toc.length; i += 27) {
        pages.push(
          textPage(
            i === 0
              ? 'Inhaltsverzeichnis'
              : 'Inhaltsverzeichnis (Fortsetzung)',
            toc.slice(i, i + 27)
          )
        );
      }

      for (let i = 0; i < selectedParts.length; i += 25) {
        pages.push(
          textPage(
            'Bauteilübersicht',
            selectedParts
              .slice(i, i + 25)
              .map(
                p =>
                  (p.shortName || p.number || '–') +
                  ' – ' +
                  p.name
              )
          )
        );
      }

      for (let i = 0; i < chosenPhotos.length; i++) {
        const p = chosenPhotos[i];

        const caption = [
          p.captured,
          parts.filter(part=>photoPartIds(p).includes(part.id)).map(part=>part.name).join(', '),
          p.location || '',
          p.description
        ]
          .filter(Boolean)
          .join(' · ') || p.name;

        pages.push(
          await imagePage(
            p.annotation || p.original,
            caption
          )
        );
      }

      for (let i = 0; i < chosenDocs.length; i++) {
        pages.push(
          ...await documentPages(chosenDocs[i])
        );
      }

      await exportA4Canvases(
        pages,
        'Bauakte – ' + name,
        projectExportName(`sbau.akte_${name.replace(
          /[^a-zA-Z0-9äöüÄÖÜ_-]/g,
          '_'
        )}.pdf`,project.shortName)
      );

      notify(`${pages.length} Seiten exportiert.`,'success');
    } catch (e) {
      notify('Export fehlgeschlagen: ' + String(e),'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="section">
      <div className="workspace-heading">
        <div>
          <AreaHeading area="Gesamtdokumentation"/>
          <p>
            Deckblatt, Inhaltsverzeichnis, Fotodokumentation und vorhandene PDF-/Bildnachweise
            zu einem PDF zusammenstellen. Nicht darstellbare Originalformate werden als Anlage ausgewiesen.
          </p>
        </div>
      </div>

      <div className="settings-panel export-panel">
        <div className="export-fields">
          <label className="field-label">
            <span id="export-scope-label">Umfang</span>
            <select
              aria-labelledby="export-scope-label"
              value={scope}
              onChange={e => {
                setScope(e.target.value);
                setTarget('');
              }}
            >
              <option value="project">Gesamtes Projekt</option>
              <option value="building">Bauwerk</option>
              <option value="part">Bauteil</option>
            </select>
          </label>

          {scope === 'building' && (
            <label className="field-label">
              <span id="export-building-label">Bauwerk</span>
              <select aria-labelledby="export-building-label" value={target} onChange={e => setTarget(e.target.value)}>
                <option value="">Bauwerk auswählen</option>
                {buildings.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </label>
          )}

          {scope === 'part' && (
            <label className="field-label">
              <span id="export-part-label">Bauteil</span>
              <select aria-labelledby="export-part-label" value={target} onChange={e => setTarget(e.target.value)}>
                <option value="">Bauteil auswählen</option>
                {parts.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
          )}
        </div>

        <p className="export-summary">
          <FileText size={16} />
          <span>
            {selectedParts.length} Bauteile · {chosenPhotos.length} Fotos · {chosenDocs.length} Qualitätsnachweise
          </span>
        </p>

        <button className="primary" disabled={busy || (scope !== 'project' && !target)} onClick={() => void exportPdf()}>
          <Download size={17} />
          {busy ? 'PDF wird erzeugt …' : 'Dokumentation als PDF exportieren'}
        </button>
      </div>
    </section>
  );
}
