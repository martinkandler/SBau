import {projectExportName} from './pdfExport';
import AreaHeading from './AreaHeading';
import {downloadCsv} from './csvExport';
import {useEffect,useMemo,useState} from 'react';
import {db,type Part,type PartCheck,type Category,type Photo,type ConstructionDocument,type AsBuiltChange} from './db';
import {evidence,detectEvidence,evidenceStatus,saveEvidenceCheck,type EvidenceKey} from './evidence';
import {showError} from './dialogs';

type Props={shortName?:string;projectId:string;parts:Part[];categories:Category[];onOpenPart:(part:Part)=>void};
export default function DocumentationOverview({shortName,projectId,parts,categories,onOpenPart}:Props){
 const [checks,setChecks]=useState<PartCheck[]>([]),[photos,setPhotos]=useState<Photo[]>([]),[documents,setDocuments]=useState<ConstructionDocument[]>([]),[changes,setChanges]=useState<AsBuiltChange[]>([]),[mode,setMode]=useState<'automatic'|'manual'>('automatic'),[search,setSearch]=useState(''),[category,setCategory]=useState(''),[status,setStatus]=useState('all'),[missing,setMissing]=useState('');
 useEffect(()=>{let alive=true;Promise.all([db.partChecks.where('projectId').equals(projectId).toArray(),db.photos.where('projectId').equals(projectId).toArray(),db.documents.where('projectId').equals(projectId).toArray(),db.asBuilt.where('projectId').equals(projectId).toArray()]).then(([c,p,d,a])=>{if(alive){setChecks(c);setPhotos(p);setDocuments(d);setChanges(a)}});return()=>{alive=false}},[projectId]);
 const [saving,setSaving]=useState(false);
 const rows=useMemo(()=>parts.map(part=>{
  const partChecks=checks.filter(check=>check.partId===part.id);
  const found=mode==='automatic'?detectEvidence(part.id,photos,documents,changes):new Set(partChecks.filter(c=>c.done).map(c=>c.key));
  return {part,...evidenceStatus(found,partChecks)};
 }),[parts,checks,photos,documents,changes,mode]);
 const complete=rows.filter(r=>r.count===r.required).length;
 const started=rows.filter(r=>r.count>0&&r.count<r.required).length;
 const empty=rows.length-complete-started;
 const required=rows.reduce((sum,r)=>sum+r.required,0);
 const percent=required?Math.round(rows.reduce((sum,r)=>sum+r.count,0)/required*100):rows.length?100:0;
 const filtered=rows.filter(r=>(r.part.name+' '+(r.part.number||'')+' '+(r.part.building||'')).toLocaleLowerCase('de').includes(search.toLocaleLowerCase('de'))
  &&(!category||r.part.categoryId===category)
  &&(status==='all'||(status==='complete'&&r.count===r.required)||(status==='partial'&&r.count>0&&r.count<r.required)||(status==='empty'&&!r.count&&r.required>0))
  &&(!missing||(!r.done.has(missing)&&!r.excluded.has(missing)))).sort((a,b)=>a.part.name.localeCompare(b.part.name,'de'));
 const exportCsv=()=>{const records=[['Bauteil','Nummer','Kategorie','Nachweise bestätigt','Zutreffende Nachweise','Fortschritt (%)',...evidence.map(e=>e[1])],...filtered.map(r=>[
  r.part.name,r.part.number||'',categories.find(c=>c.id===r.part.categoryId)?.name||'',r.count,r.required,r.percent,
  ...evidence.map(([key])=>r.excluded.has(key)?'Nicht zutreffend':r.done.has(key)?'Ja':'Nein')
 ])];downloadCsv(records,projectExportName('sbau.akte_Dokumentationsstatus.csv',shortName))};
 const updateApplicability=async(part:Part,key:EvidenceKey,notApplicable:boolean)=>{
  setSaving(true);
  try{
   const item=await saveEvidenceCheck(part,key,{notApplicable});
   setChecks(previous=>[...previous.filter(check=>check.id!==item.id),item]);
  }catch(error){showError(String(error))}
  finally{setSaving(false)}
 };
 return <section className="section doc-overview"><div className="parts-heading"><div><AreaHeading area="Nachweisübersicht"/><p>Projektweiter Überblick über erkannte Dateien und manuelle Bestätigungen je Bauteil.</p></div><button type="button" onClick={exportCsv}>CSV exportieren</button></div><div className="doc-filters doc-evaluation"><label className="field-label">Auswertung <select value={mode} onChange={e=>setMode(e.target.value as 'automatic'|'manual')}><option value="automatic">Automatisch erkannte Nachweise</option><option value="manual">Manuell bestätigte Nachweise</option></select></label></div><div className="doc-kpis"><div><strong>{percent}%</strong><span>Gesamtfortschritt</span></div><div><strong>{complete}</strong><span>Vollständig</span></div><div><strong>{started}</strong><span>Teilweise dokumentiert</span></div><div><strong>{empty}</strong><span>Ohne Bestätigung</span></div></div><progress className="doc-overall-progress" value={percent} max={100}/><div className="doc-filters"><input aria-label="Bauteil suchen" placeholder="Bauteil oder Nummer suchen …" value={search} onChange={e=>setSearch(e.target.value)}/><select aria-label="Kategorie" value={category} onChange={e=>setCategory(e.target.value)}><option value="">Alle Kategorien</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select><select aria-label="Dokumentationsstatus" value={status} onChange={e=>setStatus(e.target.value)}><option value="all">Alle Status</option><option value="complete">Vollständig</option><option value="partial">Teilweise</option><option value="empty">Ohne Bestätigung</option></select><select aria-label="Fehlender Nachweis" value={missing} onChange={e=>setMissing(e.target.value)}><option value="">Alle Nachweisarten</option>{evidence.map(([key,label])=><option key={key} value={key}>Fehlt: {label}</option>)}</select><button type="button" onClick={()=>{setSearch('');setCategory('');setStatus('all');setMissing('')}}>Filter zurücksetzen</button></div><p className="doc-count">{filtered.length} von {parts.length} Bauteilen angezeigt</p><div className="doc-table-scroll"><table className="doc-table"><thead><tr><th>Bauteil</th><th>Kategorie</th><th>Status</th><th>Fortschritt</th><th>Fehlende Nachweise</th><th></th></tr></thead><tbody>{filtered.map(r=><tr key={r.part.id}><td><strong>{r.part.name}</strong>{r.part.number&&<small>{r.part.number}</small>}</td><td>{categories.find(c=>c.id===r.part.categoryId)?.name||'–'}</td><td><span className={'doc-status '+(r.count===r.required?'done':r.count?'partial':'empty')}>{r.count===r.required?'Vollständig':r.count?'Teilweise':'Offen'}</span></td><td><div className="doc-progress"><progress value={r.required?r.count:1} max={r.required||1}/><span>{r.required?r.count+'/'+r.required:'Keine erforderlich'}</span></div></td><td>{r.count===r.required?'Keine':evidence.filter(([key])=>!r.done.has(key)&&!r.excluded.has(key)).map(([,label])=>label).join(', ')}</td><td><button type="button" onClick={()=>onOpenPart(r.part)}>Öffnen</button>
 <details className="evidence-applicability"><summary>Nachweise festlegen{r.excluded.size?' ('+r.excluded.size+')':''}</summary>
 <p>Nicht zutreffende Nachweise</p>{evidence.map(([key,label])=><label key={key}><input type="checkbox" checked={r.excluded.has(key)} disabled={saving} onChange={e=>void updateApplicability(r.part,key,e.target.checked)}/>{label}</label>)}
 </details></td></tr>)}</tbody></table>{!filtered.length&&<p className="doc-empty">Keine Bauteile für diese Filter gefunden.</p>}</div><p className="doc-disclaimer">Automatische Erkennung berücksichtigt nur dem Bauteil zugeordnete Dateien und deren Dokumentart. Projektweite Dokumente, Vollständigkeit des Inhalts und fachliche Qualität werden nicht automatisch geprüft. Manuelle Bestätigungen bleiben separat erhalten.</p></section>
}
