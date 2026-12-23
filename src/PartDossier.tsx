import PartLV from './PartLV';
import RelatedPlanList from './RelatedPlanList';
import type {RelatedPlan} from './planLinks';
import DocumentMedia,{useDocumentUrl} from './DocumentMedia';
import GuardedDialog from './GuardedDialog';
import {createPortal} from 'react-dom';
import {projectExportName} from './pdfExport';
import {photoPartIds} from './photoLinks';
import {changePartIds,uniqueChanges} from './asBuiltGroups';
import {documentMatchesPart} from './documentLinks';
import {useEffect,useState} from 'react';
import {db,type Part,type Photo,type ConstructionDocument,type AsBuiltChange,type Plan,type PartCheck} from './db';
import {detectEvidence,evidence as checklist,evidenceStatus,saveEvidenceCheck,type EvidenceKey} from './evidence';
import {showError} from './dialogs';

type Props={onChanged:()=>Promise<void>;shortName?:string;onRecordWork:()=>void;part:Part;photos:Photo[];documents:ConstructionDocument[];plans:Plan[];related:RelatedPlan[];onOpenRelated:(id:string)=>void;onOpenPhotos:()=>void;onOpenDocuments:()=>void;onOpenPlan:()=>void};
export default function PartDossier({onChanged,shortName,part,photos,documents,plans,related,onOpenRelated,onOpenPhotos,onOpenDocuments,onOpenPlan,onRecordWork}:Props){
 const [tab,setTab]=useState<'status'|'photos'|'documents'|'plans'|'changes'|'billing'>('status');
 const [checks,setChecks]=useState<PartCheck[]>([]);
 const [previewId,setPreviewId]=useState('');
 const [saving,setSaving]=useState(false);
 useEffect(()=>{let active=true;db.partChecks.where('partId').equals(part.id).toArray().then(rows=>{if(active)setChecks(rows)});return()=>{active=false}},[part.id]);
 const toggle=async(key:EvidenceKey,patch:Pick<Partial<PartCheck>,'done'|'notApplicable'>)=>{
  setSaving(true);
  try{
   const item=await saveEvidenceCheck(part,key,patch);
   setChecks(rows=>[...rows.filter(c=>c.key!==key),item]);
  }catch(error){showError(String(error))}
  finally{setSaving(false)}
 };
 const {count:completed,required,percent:percentage,excluded}=evidenceStatus(new Set(checks.filter(check=>check.done).map(check=>check.key)),checks);
 const [changes,setChanges]=useState<AsBuiltChange[]>([]);
 const [urls,setUrls]=useState<Record<string,string>>({});
 const partPhotos=photos.filter(photo=>photoPartIds(photo).includes(part.id)).sort((a,b)=>b.created-a.created);
 const detected=detectEvidence(part.id,photos,documents,changes);
 const automatic=evidenceStatus(detected,checks).done;
 const partDocs=documents.filter(d=>documentMatchesPart(d,part.id,part.buildingId)).sort((a,b)=>b.created-a.created);
 const preview=partDocs.find(document=>document.id===previewId);
 const previewUrl=useDocumentUrl(preview?.original);
 useEffect(()=>setPreviewId(''),[part.id]);
 useEffect(()=>{let alive=true;db.asBuilt.where('projectId').equals(part.projectId).filter(change=>changePartIds(change).includes(part.id)).toArray().then(data=>{if(alive)setChanges(uniqueChanges(data.sort((a,b)=>b.created-a.created)))});return()=>{alive=false}},[part.id]);
 useEffect(()=>{const next:Record<string,string>={};for(const p of partPhotos)next[p.id]=URL.createObjectURL(p.annotation||p.original);for(const d of partDocs)next[d.id]=URL.createObjectURL(d.original);setUrls(next);return()=>Object.values(next).forEach(URL.revokeObjectURL)},[photos,documents,part.id]);
 return <section className="dossier"><div className="dossier-heading"><div><h3>Digitale Bauteilakte</h3><p>Alle zugeordneten Nachweise an einem Ort</p></div><div className="dossier-actions"><button type="button" onClick={onOpenPlan}>Im Übersichtsplan</button><button type="button" className="primary" onClick={onRecordWork}>Leistung erfassen</button></div></div>
 <div className="dossier-progress" aria-label={`Dokumentationsstand ${percentage} Prozent`}><div><strong>Dokumentationsstand: {percentage}%</strong><span>{completed} von {required} zutreffenden Nachweisen bestätigt</span></div><progress value={required?completed:1} max={required||1}/></div>
 <p className="dossier-status-hint">Automatisch erkannt: {automatic.size} von {required} zutreffenden Nachweisarten. Die Erkennung basiert auf Zuordnung und Dokumentart, nicht auf einer fachlichen Prüfung. Manuelle Häkchen bleiben unabhängig davon.</p><div className="dossier-stats"><span><strong>{partPhotos.length}</strong> Fotos</span><span><strong>{partDocs.length}</strong> Dokumente</span><span><strong>{changes.length}</strong> Bestandsänderungen</span></div>
 <div className="dossier-tabs" role="tablist" aria-label="Inhalt der Bauteilakte">{([['status','Status'],['photos','Fotos'],['documents','Dokumente'],['plans','Pläne'],['changes','Bestandsänderungen'],['billing','LV & Abrechnung']] as const).map(([id,label])=><button type="button" role="tab" aria-selected={tab===id} className={tab===id?'active':''} key={id} onClick={()=>setTab(id)}>{label}</button>)}</div>
 {tab==='billing'&&<PartLV key={part.id} part={part} onChanged={onChanged}/>}
 {tab==='status'&&<div className="dossier-content"><p className="dossier-status-hint">Bestätige die vorhandenen Nachweise manuell. Die Häkchen sind eine Dokumentationshilfe und keine automatische Qualitäts- oder Vollständigkeitsprüfung.</p><div className="dossier-checklist">{checklist.map(([key,label])=><div key={key} className="dossier-check evidence-check">
  <label><input type="checkbox" checked={!excluded.has(key)&&!!checks.find(c=>c.key===key)?.done} disabled={saving||excluded.has(key)} onChange={e=>void toggle(key,{done:e.target.checked})}/>
   <span className="evidence-description"><strong>{label}</strong>{!excluded.has(key)&&<small>{automatic.has(key)?'Datei erkannt':'Kein zugeordneter Nachweis erkannt'}</small>}</span>
  </label>
  <label className="evidence-secondary"><input type="checkbox" aria-label={label+' – Nicht zutreffend'} checked={excluded.has(key)} disabled={saving} onChange={e=>void toggle(key,{notApplicable:e.target.checked})}/> Nicht zutreffend</label>
 </div>)}</div></div>}
 {tab==='photos'&&<div className="dossier-content">{partPhotos.length?<div className="dossier-photo-grid">{partPhotos.map(p=><a key={p.id} href={urls[p.id]} target="_blank" rel="noreferrer" title={p.name}><img src={urls[p.id]} alt={p.name||'Bauteilfoto'} loading="lazy"/><span>{p.name||'Foto'}{p.captured?' · '+p.captured:''}</span></a>)}</div>:<p className="dossier-empty">Noch keine Fotos zugeordnet.</p>}<button type="button" onClick={onOpenPhotos}>Fotodokumentation öffnen</button></div>}
 {tab==='documents'&&<div className="dossier-content">{partDocs.length?<div className="dossier-file-list">{partDocs.map(d=><div className="dossier-document-row" key={d.id}><button type="button" onClick={()=>setPreviewId(d.id)}><strong>{d.name}</strong><small>{d.kind||'Dokument'} · {new Date(d.created).toLocaleDateString('de-DE')}</small></button><a href={urls[d.id]} download={projectExportName(d.name||'Dokument',shortName)}>Herunterladen ↓</a></div>)}</div>:<p className="dossier-empty">Noch keine Dokumente zugeordnet.</p>}<button type="button" onClick={onOpenDocuments}>Dokumentenverwaltung öffnen</button></div>}
 {tab==='plans'&&<div className="dossier-content"><RelatedPlanList entries={related} onOpen={onOpenRelated}/></div>}
 {tab==='changes'&&<div className="dossier-content">{changes.length?<div className="dossier-file-list">{changes.map(c=><div className="dossier-change" key={c.id}><strong>{c.number?c.number+' · ':''}{c.name||'Bestandsänderung'}</strong><small>{c.status||'Ohne Status'} · {c.date||new Date(c.created).toLocaleDateString('de-DE')} · {plans.find(p=>p.id===c.planId)?.name||'Plan nicht vorhanden'}</small><p>{c.description}</p></div>)}</div>:<p className="dossier-empty">Noch keine Bestandsänderungen mit diesem Bauteil verknüpft.</p>}</div>}
 {preview&&createPortal(<GuardedDialog onDiscard={()=>setPreviewId('')}>{close=><div className="doc-dialog" role="dialog" aria-modal="true" aria-label="Dokumentvorschau"><div className="doc-dialog-head"><strong>{preview.name}</strong><button type="button" autoFocus onClick={close}>Schließen</button></div><DocumentMedia url={previewUrl} blob={preview.original} name={preview.name} mime={preview.mime}/><div className="doc-foot"><a href={previewUrl||undefined} target="_blank" rel="noreferrer">Separat öffnen</a></div></div>}</GuardedDialog>,document.body)}
 </section>
}
