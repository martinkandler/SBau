import {invoiceList,compare,counts,type Invoice} from './invoice';
import {photoPartIds} from './photoLinks';
import {AreaIcon} from './AreaHeading';
import CoverPicture from './CoverPicture';
import {entryAmount,formatAmount} from './accountingAmounts';
import {useCoverUrl} from './projectCover';
import {lvKind} from './lvKind';
import {useEffect,useMemo,useState,type ReactElement} from 'react';
import {AlertTriangle,Building2,Calculator,Camera,CheckCircle2,ChevronRight,FileCheck2,FileText,HardHat,Map as MapIcon,Pencil} from 'lucide-react';
import {db,type Project,type Part,type Building,type Plan,type Photo,type ConstructionDocument,type AsBuiltChange,type LVPosition,type AccountingEntry,type AccountingSheet,type PartCheck} from './db';
import {evidence,detectEvidence,evidenceStatus} from './evidence';

type Props={
  project:Project;
  parts:Part[];
  buildings:Building[];
  plans:Plan[];
  photos:Photo[];
  documents:ConstructionDocument[];
  onOpenRecent:(kind:'photo'|'doc',id:string)=>void;
  onNavigate:(area:string)=>void;
  onEdit:()=>void;
};
type Extra={invoices:Invoice[];changes:AsBuiltChange[];positions:LVPosition[];entries:AccountingEntry[];sheets:AccountingSheet[];checks:PartCheck[]};
type Attention={key:string;text:string;count?:number;area:string;tone:'todo'|'warn'};

const money=(v:number)=>v.toLocaleString('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2});
const day=(ms:number)=>new Date(ms).toLocaleDateString('de-DE');
const isHeading=(p:LVPosition)=>p.rowType==='Titel'||p.rowType==='Untertitel';
const parseDay=(v:string)=>{const t=Date.parse(v);return Number.isFinite(t)?t:NaN};
const plural=(n:number,one:string,many:string)=>n===1?one:many;
const GAP_AREA:Record<string,string>={photos:'Fotodokumentation',asbuilt:'Bestandsplanung'};

/** Projekt-Dashboard: Überblick über Stand, offene Punkte, Abrechnung und letzte Änderungen. */
export default function Dashboard({project,parts,buildings,plans,photos,documents,onOpenRecent,onNavigate,onEdit}:Props){
  const coverUrl=useCoverUrl(project.coverImage);
  const [extra,setExtra]=useState<Extra|null>(null);

  useEffect(()=>{
    let alive=true;
    Promise.all([
      db.asBuilt.where('projectId').equals(project.id).toArray(),
      db.lvPositions.where('projectId').equals(project.id).toArray(),
      db.accountingEntries.where('projectId').equals(project.id).toArray(),
      db.accountingSheets.where('projectId').equals(project.id).toArray(),
      db.partChecks.where('projectId').equals(project.id).toArray(),invoiceList(project.id)
    ]).then(([changes,positions,entries,sheets,checks,invoices])=>{if(alive)setExtra({changes,positions,entries,sheets,checks,invoices})});
    return()=>{alive=false};
  },[project.id]);

  const rows=useMemo(()=>parts.map(part=>evidenceStatus(
    detectEvidence(part.id,photos,documents,extra?.changes||[]),
    extra?.checks.filter(check=>check.partId===part.id)||[]
  )),[parts,photos,documents,extra]);
  const complete=rows.filter(r=>r.count===r.required).length;
  const started=rows.filter(r=>r.count>0&&r.count<r.required).length;
  const empty=rows.length-complete-started;
  const total=rows.reduce((sum,r)=>sum+r.required,0);
  const percent=total?Math.round(rows.reduce((sum,r)=>sum+r.count,0)/total*100):rows.length?100:0;
  const coverage=useMemo(()=>evidence.map(([key,label])=>({key,label,count:rows.filter(r=>r.done.has(key)).length,required:rows.filter(r=>!r.excluded.has(key)).length})),[rows]);

  const attention=useMemo<Attention[]>(()=>{
    const items:Attention[]=[];
    if(!buildings.length)items.push({key:'no-buildings',text:'Noch kein Bauwerk angelegt',area:'Bauteile',tone:'todo'});
    if(buildings.length&&!parts.length)items.push({key:'no-parts',text:'Noch keine Bauteile angelegt',area:'Bauteile',tone:'todo'});
    if(!plans.length)items.push({key:'no-plans',text:'Noch kein Plan importiert',area:'Planverwaltung',tone:'todo'});
    if(rows.length&&empty)items.push({key:'no-evidence',text:plural(empty,'Bauteil ohne jeden Nachweis','Bauteile ohne jeden Nachweis'),count:empty,area:'Nachweisübersicht',tone:'warn'});
    // die drei größten Lücken je Nachweisart
    coverage.map(c=>({...c,missing:c.required-c.count})).filter(c=>c.missing>0).sort((a,b)=>b.missing-a.missing).slice(0,3)
      .forEach(g=>items.push({key:'gap-'+g.key,text:g.label+': bei '+g.missing+' von '+g.required+' '+plural(g.required,'Bauteil','Bauteilen')+' noch offen',area:GAP_AREA[g.key]||'Qualitätsnachweise',tone:'warn'}));
    const looseDocs=documents.filter(d=>!d.partId&&!(d.partIds&&d.partIds.length)).length;
    if(looseDocs)items.push({key:'loose-docs',text:plural(looseDocs,'Dokument ohne Bauteilzuordnung','Dokumente ohne Bauteilzuordnung'),count:looseDocs,area:'Qualitätsnachweise',tone:'warn'});
    const loosePhotos=photos.filter(photo=>!photoPartIds(photo).length).length;
    if(loosePhotos)items.push({key:'loose-photos',text:plural(loosePhotos,'Foto ohne Bauteilzuordnung','Fotos ohne Bauteilzuordnung'),count:loosePhotos,area:'Fotodokumentation',tone:'warn'});
    const drafts=(extra?.sheets||[]).filter(s=>s.status==='Entwurf').length;
    if(drafts)items.push({key:'draft-sheets',text:plural(drafts,'Abrechnungszettel im Entwurf','Abrechnungszettel im Entwurf'),count:drafts,area:'Abrechnung',tone:'warn'});
    return items;
  },[buildings,parts,plans,rows,empty,coverage,documents,photos,extra]);

  const billing=useMemo(()=>{
    if(!extra)return null;
    const positions=extra.positions.filter(p=>!p.archived&&!isHeading(p));
    const byPosition=new Map(extra.positions.map(position=>[position.id,position]));
    const summaries=new Map(extra.sheets.map(sheet=>[sheet.id,{amount:0,updated:sheet.updated}]));
    let missingAmounts=0;
    for(const entry of extra.entries){
      const summary=summaries.get(entry.sheetId);
      if(!summary||!counts(entry)||entry.entryType==='Nachreichung'&&!entry.quantityText)continue;
      summary.updated=Math.max(summary.updated,entry.updated);
      const cents=entryAmount(entry,byPosition.get(entry.positionId));
      if(cents===undefined)missingAmounts++;
      else summary.amount+=cents;
    }
    const latest=extra.sheets.reduce<AccountingSheet|undefined>((current,sheet)=>
      !current||summaries.get(sheet.id)!.updated>summaries.get(current.id)!.updated?sheet:current,undefined);
    const now=new Date();
    const monthFormat=new Intl.DateTimeFormat('de-DE',{month:'short',year:'2-digit'});
    const months=Array.from({length:6},(_,index)=>{
      const date=new Date(now.getFullYear(),now.getMonth()+index-5,1);
      const key=date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0');
      return {key,label:monthFormat.format(date),amount:0};
    });
    let totalAmount=0;
    for(const sheet of extra.sheets){
      const amount=summaries.get(sheet.id)!.amount;
      totalAmount+=amount;
      const month=months.find(item=>item.key===sheet.to.slice(0,7));
      if(month)month.amount+=amount;
    }
    return {
      invoice:extra.invoices.at(-1),
      prior:extra.invoices.at(-2),
      volume:positions.reduce((sum,p)=>sum+Math.round(p.contractQty*p.unitPrice*100),0),
      outstanding:extra.invoices.reduce((sum,invoice,i)=>{
       if(!i||!invoice.submission)return sum;
       const differences=compare(invoice,extra.invoices[i-1],positions);
       return sum+differences.reduce((value,row)=>value+(
        (row.status==='Nicht abgerechnet'||row.status==='Mindermenge')&&!['Erledigt','Abweichung akzeptiert','Übertragen'].includes(invoice.actions[row.key]?.status)
         ?Math.max(0,-(row.amount||0)):0),0);
      },0),
      contract:positions.filter(p=>lvKind(p.kind)==='Vertrag').reduce((sum,p)=>sum+(p.contractQty*p.unitPrice||0),0),
      count:positions.length, latest, latestAmount:latest?summaries.get(latest.id)!.amount:0,
      totalAmount,months,missingAmounts,maxMonth:Math.max(1,...months.map(month=>Math.abs(month.amount))),sheetCount:extra.sheets.length, entryCount:extra.entries.length,
      fieldCount:extra.entries.filter(e=>e.fieldEnabled??Boolean(e.fieldSheetNo)).length,
    };
  },[extra]);

  const recent=useMemo(()=>[
    ...photos.map(p=>({id:p.id,kind:'photo' as const,name:p.name,sub:p.captured?'Aufnahme '+new Date(p.captured).toLocaleDateString('de-DE'):'Foto',created:p.created})),
    ...documents.map(d=>({id:d.id,kind:'doc' as const,name:d.name,sub:d.kind||'Dokument',created:d.created}))
  ].sort((a,b)=>b.created-a.created).slice(0,6),[photos,documents]);

  const span=useMemo(()=>{
    const start=parseDay(project.start),end=parseDay(project.end);
    if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)return null;
    const now=Date.now();
    const share=Math.max(0,Math.min(100,Math.round((now-start)/(end-start)*100)));
    const left=Math.ceil((end-now)/86400000);
    return {share,text:now<start?'Beginnt am '+day(start):left>=0?'Noch '+left+' '+plural(left,'Tag','Tage'):'Bauzeit seit '+Math.abs(left)+' '+plural(Math.abs(left),'Tag','Tagen')+' überschritten'};
  },[project.start,project.end]);

  const tiles:{area:string;icon:ReactElement;count:number;label:string}[]=[
    {area:'Bauwerke',icon:<Building2 size={20}/>,count:buildings.length,label:plural(buildings.length,'Bauwerk','Bauwerke')},
    {area:'Bauteile',icon:<HardHat size={20}/>,count:parts.length,label:plural(parts.length,'Bauteil','Bauteile')},
    {area:'Planverwaltung',icon:<MapIcon size={20}/>,count:plans.length,label:plural(plans.length,'Plan','Pläne')},
    {area:'Fotodokumentation',icon:<Camera size={20}/>,count:photos.length,label:plural(photos.length,'Foto','Fotos')},
    {area:'Qualitätsnachweise',icon:<FileCheck2 size={20}/>,count:documents.length,label:plural(documents.length,'Dokument','Dokumente')}
  ];
  const meta=[project.client,project.location,project.costCenter&&'Kostenstelle '+project.costCenter,project.contract&&'Vertrag '+project.contract].filter(Boolean) as string[];

  return <div className="dash" aria-label="Projekt-Dashboard">
    <div className={'dash-head'+(coverUrl?' has-cover':'')}>
      {coverUrl&&<CoverPicture className="dash-cover" url={coverUrl} view={project.coverView}/>}
      <div className="dash-title">
        <div className="eyebrow dash-area-heading"><AreaIcon area="Dashboard"/> PROJEKT-DASHBOARD</div>
        <h1>{project.name}</h1>
        {meta.length>0&&<div className="dash-meta">{meta.map(m=><span key={m}>{m}</span>)}</div>}
        {span&&<div className="dash-span"><div className="dash-bar" role="progressbar" aria-label="Verstrichene Bauzeit" aria-valuemin={0} aria-valuemax={100} aria-valuenow={span.share}><span style={{width:span.share+'%'}}/></div><small>{day(parseDay(project.start))} – {day(parseDay(project.end))} · {span.text}</small></div>}
      </div>
      <div className="dash-actions">
        <button type="button" onClick={onEdit}><Pencil size={16}/> Projekt bearbeiten</button>
        <button type="button" className="primary" onClick={()=>onNavigate('Übersichtspläne')}><MapIcon size={16}/> Plan öffnen</button>
      </div>
    </div>

    <div className="dash-tiles">
      {tiles.map(t=><button type="button" key={t.area} className="dash-tile" onClick={()=>onNavigate(t.area==='Bauwerke'?'Bauteile':t.area)}><span className="dash-ico" aria-hidden="true">{t.icon}</span><span className="dash-tile-label"><strong>{t.count}</strong><span>{t.label}</span></span><ChevronRight size={16} aria-hidden="true"/></button>)}
    </div>

    <div className="dash-grid">
      <section className="dash-card" aria-labelledby="dash-h-doc">
        <h2 id="dash-h-doc">Dokumentationsstand</h2>
        {rows.length?<>
          <div className="dash-percent"><strong>{percent}%</strong><span>Gesamtfortschritt über {rows.length} {plural(rows.length,'Bauteil','Bauteile')}</span></div>
          <div className="dash-bar" role="progressbar" aria-label="Gesamtfortschritt" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><span style={{width:percent+'%'}}/></div>
          <div className="dash-counts"><span><b>{complete}</b> vollständig</span><span><b>{started}</b> teilweise</span><span><b>{empty}</b> ohne Nachweis</span></div>
          <ul className="dash-list">
            {coverage.map(c=><li key={c.key}><button type="button" className="dash-row" onClick={()=>onNavigate('Nachweisübersicht')}>
              <span className="dash-row-label">{c.label}</span>
              <span className="dash-bar small" aria-hidden="true"><span style={{width:(c.required?Math.round(c.count/c.required*100):0)+'%'}}/></span>
              <span className="dash-row-count">{c.required?c.count+'/'+c.required:'–'}</span>
            </button></li>)}
          </ul>
        </>:<p className="dash-empty">Sobald Bauteile angelegt sind, erscheint hier der Dokumentationsstand.</p>}
      </section>

      <section className="dash-card" aria-labelledby="dash-h-bill">
        <h2 id="dash-h-bill">Abrechnungsvorbereitung</h2>
        {billing?<><dl className="dash-billing-totals">
          <div><dt>Vrsl. Betrag des letzten Zettels (netto)</dt>
            <dd>{billing.latest?formatAmount(billing.latestAmount):'–'}</dd>
            {billing.latest&&<dd className="dash-billing-note">{billing.latest.name} · {billing.latest.status}</dd>}
          </div>
          <div><dt>Vrsl. Gesamtsumme aller Zettel (netto)</dt><dd>{formatAmount(billing.totalAmount)}</dd></div>
        </dl>
        {billing.missingAmounts>0&&<p className="dash-billing-note">{billing.missingAmounts} {billing.missingAmounts===1?'Leistung ohne berechenbaren Betrag':'Leistungen ohne berechenbaren Betrag'}</p>}
        <dl className="dash-facts">
          <div><dt>LV-Positionen</dt><dd>{billing.count}</dd></div>
          <div><dt>Vertragssumme netto</dt><dd>{money(billing.contract)} €</dd></div>
           {billing.invoice&&<>
           <div><dt>Bis {billing.invoice.number}. AR netto</dt><dd>{formatAmount(billing.invoice.total)}</dd></div>
           {billing.prior&&<div><dt>Zuwachs seit {billing.prior.number}. AR netto</dt><dd>{formatAmount(billing.invoice.total-billing.prior.total)}</dd></div>}
           {billing.volume>0&&<>
            <div><dt>LV inkl. Nachträge netto</dt><dd>{formatAmount(billing.volume)}</dd></div>
            <div><dt>Rechnerischer Rest netto</dt><dd>{formatAmount(billing.volume-billing.invoice.total)}</dd></div>
            <div><dt>Abrechnungsstand zum Projekt-LV</dt><dd>{(billing.invoice.total/billing.volume*100).toLocaleString('de-DE',{maximumFractionDigits:1})} %</dd></div>
           </>}
           {extra?.invoices.some((a,i)=>i>0&&a.submission)&&<div><dt>Vrsl. offene Differenzen netto</dt><dd>{formatAmount(billing.outstanding)}</dd></div>}
          </>}
          <div><dt>Abrechnungszettel</dt><dd>{billing.sheetCount}</dd></div>
          <div><dt>Erfasste Leistungen</dt><dd>{billing.entryCount}</dd></div>
          <div><dt>Feldaufmaße</dt><dd>{billing.fieldCount}</dd></div>
          
        </dl></>:<p className="dash-empty">Wird geladen …</p>}
        <div className="dash-actions">
          <button type="button" className="dash-link" onClick={()=>onNavigate('Leistungsverzeichnis')}><FileText size={16}/> Zum Leistungsverzeichnis</button>
          <button type="button" className="dash-link" onClick={()=>onNavigate('Abrechnung')}><Calculator size={16}/> Zur Abrechnung</button>
        </div>
      </section>

      <section className="dash-card" aria-labelledby="dash-h-recent">
        <h2 id="dash-h-recent">Zuletzt hinzugefügt</h2>
        {recent.length?<ul className="dash-list">
          {recent.map(r=><li key={r.kind+r.id}><button type="button" className="dash-row dash-att" onClick={()=>onOpenRecent(r.kind,r.id)}>
            <span className="dash-att-icon info" aria-hidden="true">{r.kind==='photo'?<Camera size={17}/>:<FileCheck2 size={17}/>}</span>
            <span className="dash-row-label"><span className="dash-recent-name">{r.name}</span><small>{r.sub} · hinzugefügt am {day(r.created)}</small></span>
            <ChevronRight size={16} aria-hidden="true"/>
          </button></li>)}
        </ul>:<p className="dash-empty">Noch keine Fotos oder Dokumente.</p>}
      </section>
      <section className="dash-card" aria-labelledby="dash-h-months">
        <h2 id="dash-h-months">Vrsl. Abrechnungsbeträge nach Monat</h2>
        <p className="dash-billing-note">Netto nach Enddatum des Abrechnungszettels · alle Zettelstatus</p>
        {billing?<ul className="dash-months">{billing.months.map(month=><li key={month.key}>
          <span>{month.label}</span>
          <span className="dash-bar" aria-hidden="true"><span style={{width:100*Math.abs(month.amount)/billing.maxMonth+'%'}}/></span>
          <strong>{formatAmount(month.amount)}</strong>
        </li>)}</ul>:<p className="dash-empty">Wird geladen …</p>}
      </section>

      <section className="dash-card" aria-labelledby="dash-h-att">
        <h2 id="dash-h-att">Braucht Aufmerksamkeit</h2>
        {attention.length?<ul className="dash-list">
          {attention.map(a=><li key={a.key}><button type="button" className="dash-row dash-att" onClick={()=>onNavigate(a.area)}>
            <span className={'dash-att-icon '+a.tone} aria-hidden="true">{a.tone==='warn'?<AlertTriangle size={17}/>:<FileText size={17}/>}</span>
            <span className="dash-row-label">{a.count!==undefined&&<b>{a.count} </b>}{a.text}</span>
            <ChevronRight size={16} aria-hidden="true"/>
          </button></li>)}
        </ul>:<p className="dash-ok"><CheckCircle2 size={20} aria-hidden="true"/> Keine offenen Punkte. Alle Nachweise sind vollständig und zugeordnet.</p>}
      </section>

    </div>
  </div>;
}
