import {liveQuery} from 'dexie';
import {useLoadingIndicator} from './LoadingIndicator';
import DocumentMedia,{useDocumentUrl} from './DocumentMedia';
import AreaHeading from './AreaHeading';
import GuardedDialog,{useConfirmDiscard} from './GuardedDialog';
import {downloadBlob,projectExportName} from './pdfExport';
import {showError} from './dialogs';
import {effectiveCategories} from './categoryService';
import {confirmDialog} from './dialogs';
import AccountingTreePicker,{scopeTree} from './AccountingTreePicker';
import {loadDocumentKinds,defaultKinds} from './DocumentKindSettings';
import {suggestParts} from './importSuggestions';
import {documentMatchesPart,documentPartIds,documentBuildingIds,assignDocumentScope} from './documentLinks';
import {useEffect,useMemo,useState} from 'react';
import {FileText,Upload,Trash2,Download,Search,X,ExternalLink,CheckSquare,Eye,FolderTree} from 'lucide-react';
import {db,uid,type Building,type Part,type ConstructionDocument} from './db';

type Assignment={partIds:string[];buildingIds:string[]};
type ImportFile=Assignment&{id:string;file:File;kind:string;archiveCategoryId:string};
const emptyAssignment:Assignment={partIds:[],buildingIds:[]};

export default function DocumentWorkspace({shortName,projectId,parts,buildings,initialDocument,initialPartId='',onCountChange}:{shortName?:string;initialDocument?:ConstructionDocument;projectId:string;parts:Part[];buildings:Building[];initialPartId?:string;onCountChange?:()=>void}){
 const [archiveCategories,setArchiveCategories]=useState<import('./db').AppCategory[]>([]);
 useEffect(()=>{void effectiveCategories('quality',projectId).then(setArchiveCategories)},[projectId]);
 const [kinds,setKinds]=useState<string[]>(defaultKinds);const [pending,setPending]=useState<ImportFile[]>([]),[importing,setImporting]=useState(false);
 const discardImport=useConfirmDiscard(()=>setPending([]),importing,pending.some(item=>
  !!item.archiveCategoryId||item.buildingIds.length>0||item.kind!==(kinds.includes(suggestKind(item.file.name))?suggestKind(item.file.name):'Sonstiges Dokument')||
  item.partIds.join()!==suggestParts(item.file.name,parts).map(p=>p.id).join()));
 useLoadingIndicator(importing);
 const [marked,setMarked]=useState<string[]>([]),[bulkKind,setBulkKind]=useState(''),[bulkAssignment,setBulkAssignment]=useState<Assignment>(emptyAssignment),[bulkAction,setBulkAction]=useState<'add'|'remove'|'replace'>('add'),[onlyUnassigned,setOnlyUnassigned]=useState(false),[sort,setSort]=useState<'newest'|'oldest'|'name'|'kind'>('newest'),[busy,setBusy]=useState(false);
 const [items,setItems]=useState<ConstructionDocument[]>([]),[search,setSearch]=useState(''),[partFilter,setPartFilter]=useState(''),[kindFilter,setKindFilter]=useState(''),[selected,setSelected]=useState<ConstructionDocument|null>(initialDocument??null),[edit,setEdit]=useState<ConstructionDocument|null>(null);
 const [picker,setPicker]=useState<{assignment:Assignment;apply:(value:Assignment)=>void}|null>(null);
 const [preview,setPreview]=useState<File|null>(null);
 useEffect(()=>{
  if(!preview)return;
  const close=(event:KeyboardEvent)=>{
   if(event.key==='Escape'&&!document.querySelector('[role=alertdialog]'))setPreview(null);
  };
  window.addEventListener('keydown',close);
  return()=>window.removeEventListener('keydown',close);
 },[preview]);
 const selectedDocument=items.find(doc=>doc.id===selected?.id)||selected;
 const selectedUrl=useDocumentUrl(selectedDocument?.original);
 const previewUrl=useDocumentUrl(preview||undefined);
 const assignment=(document:ConstructionDocument)=>({partIds:documentPartIds(document),buildingIds:documentBuildingIds(document)});
 const scopeNames=({partIds,buildingIds}:Assignment)=>[
  ...buildingIds.map(id=>buildings.find(b=>b.id===id)?.name),
  ...partIds.map(id=>parts.find(p=>p.id===id)?.name)
 ].filter(Boolean).join(', ')||'Projektweit';
 const assignmentButton=(value:Assignment,apply:(value:Assignment)=>void)=>
  <div className="document-assignment"><button type="button" disabled={importing||busy} onClick={()=>setPicker({assignment:value,apply})}>
   <FolderTree size={16}/> Bauwerke / Bauteile auswählen
  </button><small>{scopeNames(value)}</small></div>;
 const reload=async()=>{setItems(await db.documents.where('projectId').equals(projectId).toArray())};
 useEffect(()=>{void loadDocumentKinds(projectId).then(list=>setKinds(list.filter(k=>!k.archived).map(k=>k.name).sort((a,b)=>a.localeCompare(b,'de'))));setPartFilter(initialPartId);setMarked([]);
  const subscription=liveQuery(()=>db.documents.where('projectId').equals(projectId).toArray()).subscribe({next:setItems,error:error=>showError(String(error))});
  return()=>subscription.unsubscribe();
 },[projectId]);
 const filtered=useMemo(()=>items.filter(d=>(!partFilter||documentMatchesPart(d,partFilter,parts.find(p=>p.id===partFilter)?.buildingId))&&(!kindFilter||d.kind===kindFilter)&&(!onlyUnassigned||(!documentPartIds(d).length&&!documentBuildingIds(d).length))&&(d.name+' '+d.description+' '+d.kind).toLowerCase().includes(search.toLowerCase())).sort((a,b)=>sort==='name'?a.name.localeCompare(b.name,'de'):sort==='kind'?a.kind.localeCompare(b.kind,'de')||a.name.localeCompare(b.name,'de'):sort==='oldest'?a.created-b.created:b.created-a.created),[items,parts,partFilter,kindFilter,search,onlyUnassigned,sort]);
 function suggestKind(name:string){const n=name.toLocaleLowerCase('de');
  if(/leistungserkl|\bdop\b/.test(n))return 'Leistungserklärung';
  if(/konformit[aä]t|\bce\b/.test(n))return 'Konformitätserklärung';
  if(/materialfreigabe/.test(n))return 'Materialfreigabe';
  if(/abnahme/.test(n))return 'Abnahmeprotokoll';
  if(/lieferschein|delivery/.test(n))return 'Lieferschein';
  if(/datenblatt/.test(n))return 'Datenblatt';
  if(/schwei.*anweisung|\bwps\b/.test(n))return 'Schweißanweisung (WPS)';
  if(/pr[uü]fbericht/.test(n))return 'Prüfbericht';
  if(/pr[uü]f|pruef|protokoll|labor/.test(n))return 'Prüfprotokoll';
  if(/material|zeugnis/.test(n))return 'Materialnachweis';
  if(/vermess|aufma[ßs]/.test(n))return 'Vermessung';
  if(/statik|berechnung/.test(n))return 'Statik';
  return 'Sonstiges Dokument';
 }
 const categoryLabels=useMemo(()=>{const byId=new Map(archiveCategories.map(c=>[c.id,c]));
  const label=(id:string,seen=new Set<string>()):string=>{const c=byId.get(id);if(!c||seen.has(id))return '';seen.add(id);const parent=c.parentId?label(c.parentId,seen):'';return [parent,`${c.code?c.code+' ':''}${c.name}`].filter(Boolean).join(' / ')};
  return archiveCategories.map(c=>({id:c.id,label:label(c.id)})).sort((a,b)=>a.label.localeCompare(b.label,'de',{numeric:true}));
 },[archiveCategories]);
 function queueFiles(files:FileList|null){if(!files)return;const valid=Array.from(files).filter(file=>file.type==='application/pdf'||file.type.startsWith('image/'));if(valid.length!==files.length)showError('Nicht unterstützte Dateien wurden ausgelassen (nur PDF/Bilder).');setPending(prev=>[...prev,...valid.map(file=>({id:uid(),file,buildingIds:[],kind:kinds.includes(suggestKind(file.name))?suggestKind(file.name):'Sonstiges Dokument',archiveCategoryId:'',partIds:suggestParts(file.name,parts).map(p=>p.id)}))]);}
 async function commitImport(){if(!pending.length||importing)return;if(pending.some(item=>!item.archiveCategoryId||!item.kind)){showError('Bitte für jede Datei QS-Ablagekategorie und Dokumentenart auswählen.');return}setImporting(true);let saved=0;try{for(const item of pending){const doc:ConstructionDocument={id:uid(),projectId,partId:item.partIds[0]||'',partIds:item.partIds,buildingId:item.buildingIds[0],buildingIds:item.buildingIds,categoryId:'',archiveCategoryId:item.archiveCategoryId,kind:item.kind,name:item.file.name,description:'',created:Date.now(),mime:item.file.type||'application/octet-stream',original:item.file};await db.documents.add(doc);saved++}setPending([]);await reload();onCountChange?.()}catch(e){setPending(v=>v.slice(saved));showError(`${saved} Dateien gespeichert. Import unterbrochen: ${String(e)}`);await reload()}finally{setImporting(false)}}
 function changePending(id:string,patch:Partial<ImportFile>){setPending(previous=>previous.map(item=>item.id===id?{...item,...patch}:item))}
 const visibleIds=filtered.map(d=>d.id);const selectedIds=marked.filter(id=>items.some(d=>d.id===id));
 const hasBulkAssignment=Boolean(bulkAssignment.buildingIds.length||bulkAssignment.partIds.length);
 async function applyBulk(){
  if(!selectedIds.length||busy)return;
  setBusy(true);
  try{
   const merge=(existing:string[],chosen:string[])=>bulkAction==='replace'?chosen:bulkAction==='remove'?existing.filter(id=>!chosen.includes(id)):[...existing,...chosen];
   await db.transaction('rw',db.documents,async()=>{
    for(const document of items.filter(d=>selectedIds.includes(d.id))){
     const next=bulkKind?{...document,kind:bulkKind}:document;
     await db.documents.put(hasBulkAssignment?assignDocumentScope(next,merge(documentPartIds(next),bulkAssignment.partIds),merge(documentBuildingIds(next),bulkAssignment.buildingIds)):next);
    }
   });
   setMarked([]);await reload();onCountChange?.();
  }catch(error){showError('Stapelbearbeitung fehlgeschlagen: '+String(error))}
  finally{setBusy(false)}
 }
 async function removeBulk(){if(!selectedIds.length||busy||!(await confirmDialog(`${selectedIds.length} Dokumente endgültig löschen?`)))return;setBusy(true);try{await db.documents.bulkDelete(selectedIds);setMarked([]);setSelected(null);await reload();onCountChange?.()}catch(e){showError('Löschen fehlgeschlagen: '+String(e))}finally{setBusy(false)}}
 async function save(){
  if(!edit)return;
  const {id,original,...metadata}=edit;
  try{
   const saved=await db.transaction('rw',db.documents,async()=>{
    const current=await db.documents.get(id);
    if(!current||current.projectId!==projectId)throw Error('Das Dokument ist nicht mehr verfügbar.');
    const saved={...current,...metadata};
    await db.documents.put(saved);
    return saved;
   });
   await reload();setSelected(saved);setEdit(null);onCountChange?.();
  }catch(error){showError(String(error))}
 }
 async function remove(d:ConstructionDocument){if(!(await confirmDialog(`Dokument „${d.name}“ endgültig löschen?`)))return;await db.documents.delete(d.id);setSelected(null);await reload();onCountChange?.()}
 const download=(d:ConstructionDocument)=>downloadBlob(d.original,projectExportName(d.name,shortName));
 return <section className="section doc-workspace"><div className="parts-heading"><div><AreaHeading area="Qualitätsnachweise"/><p>Originaldateien lokal speichern und Bauteilen zuordnen.</p></div><label className="primary doc-upload"><Upload size={17}/> Dokumente hinzufügen<input hidden multiple type="file" accept="application/pdf,image/*" onChange={e=>{queueFiles(e.target.files);e.target.value=''}}/></label></div>
 
 {pending.length>0&&<div className="import-review">
  <div className="parts-heading"><div><h3>Import prüfen · {pending.length} {pending.length===1?'Datei':'Dateien'}</h3>
   <p>Bauteile werden anhand vollständiger Kennungen im Dateinamen vorgeschlagen. Prüfe die Vorschläge und die Datei vor dem Speichern.</p>
  </div><button type="button" onClick={()=>void discardImport()} disabled={importing}>Import verwerfen</button></div>
  <div className="import-review-list">{pending.map(item=><div className="import-review-item import-file" key={item.id}>
   <div className="import-file-head">
    <div className="import-file-info">
     <strong>{item.file.name}</strong><small>{Math.round(item.file.size/1024)} KB</small>
     <button type="button" disabled={importing} onClick={()=>setPreview(item.file)}><Eye size={16}/> Vorschau</button>
    </div>
    <button className="import-file-remove" type="button" disabled={importing} onClick={async()=>{
     setPending(list=>list.filter(file=>file.id!==item.id));
    }} aria-label={'Datei '+item.file.name+' entfernen'}><X size={16}/></button>
   </div>
   <div className="import-file-fields">
    <label>QS-Ablagekategorie<select required disabled={importing} value={item.archiveCategoryId} onChange={event=>changePending(item.id,{archiveCategoryId:event.target.value})}><option value="">Bitte auswählen</option>{categoryLabels.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
    <label>Dokumentart<select disabled={importing} value={item.kind} onChange={event=>changePending(item.id,{kind:event.target.value})}>{kinds.map(k=><option key={k}>{k}</option>)}</select></label>
    <div className="import-file-assignment"><span>Zuordnung</span>{assignmentButton(item,value=>changePending(item.id,value))}</div>
   </div>
  </div>)}</div>
  <button type="button" className="primary" disabled={importing||pending.some(item=>!item.archiveCategoryId||!item.kind)} onClick={commitImport}>{importing?'Speichere …':pending.length===1?'Dokument importieren':pending.length+' Dokumente importieren'}</button>
 </div>}

 <div className="doc-filters"><label className="filter-search"><Search size={17}/><input aria-label="Dokumente suchen" placeholder="Dokumente suchen …" value={search} onChange={e=>setSearch(e.target.value)}/></label><select aria-label="Bauteilfilter" value={partFilter} onChange={e=>setPartFilter(e.target.value)}><option value="">Alle Bauteile</option>{parts.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><select aria-label="Dokumentartfilter" value={kindFilter} onChange={e=>setKindFilter(e.target.value)}><option value="">Alle Dokumentarten</option>{kinds.map(k=><option key={k}>{k}</option>)}</select><select aria-label="Sortierung" value={sort} onChange={e=>setSort(e.target.value as typeof sort)}><option value="newest">Neueste zuerst</option><option value="oldest">Älteste zuerst</option><option value="name">Name A–Z</option><option value="kind">Dokumentart A–Z</option></select><label className="doc-inline-check"><input type="checkbox" checked={onlyUnassigned} onChange={e=>setOnlyUnassigned(e.target.checked)}/> Ohne Zuordnung</label></div>
 <div className="doc-bulk-toolbar"><label className="doc-inline-check"><input type="checkbox" checked={visibleIds.length>0&&visibleIds.every(id=>marked.includes(id))} onChange={e=>setMarked(e.target.checked?Array.from(new Set([...marked,...visibleIds])):marked.filter(id=>!visibleIds.includes(id)))}/> Sichtbare auswählen</label><span>{filtered.length} Treffer · {selectedIds.length} ausgewählt</span>{selectedIds.length>0&&<button type="button" onClick={()=>setMarked([])}>Auswahl aufheben</button>}</div>
 {selectedIds.length>0&&<div className="doc-bulk-panel"><strong><CheckSquare size={17}/> Stapelbearbeitung ({selectedIds.length})</strong><label>Dokumentart<select value={bulkKind} onChange={e=>setBulkKind(e.target.value)}><option value="">Unverändert</option>{kinds.map(k=><option key={k}>{k}</option>)}</select></label>{assignmentButton(bulkAssignment,setBulkAssignment)}<label>Zuordnung<select value={bulkAction} onChange={e=>setBulkAction(e.target.value as typeof bulkAction)}><option value="add">Hinzufügen</option><option value="remove">Entfernen</option><option value="replace">Alle ersetzen</option></select></label><button type="button" className="primary" disabled={busy||(!bulkKind&&!hasBulkAssignment)} onClick={applyBulk}>Änderungen anwenden</button><button type="button" className="danger" disabled={busy} onClick={removeBulk}><Trash2 size={15}/> Auswahl löschen</button></div>}
 <p className="doc-hint">Dokumentarten werden beim Hochladen anhand des Dateinamens vorgeschlagen. Bitte fachlich prüfen.</p>
 <div className="doc-grid">{filtered.map(d=><div key={d.id} className="doc-tile-wrap"><label className="doc-tile-check" title="Dokument auswählen"><input aria-label={d.name+" auswählen"} type="checkbox" checked={marked.includes(d.id)} onChange={e=>setMarked(v=>e.target.checked?[...v,d.id]:v.filter(id=>id!==d.id))}/></label><button className="doc-tile" onClick={()=>setSelected(d)}><span className="doc-icon"><FileText size={27}/></span><strong title={d.name}>{d.name}</strong><small>{d.kind} · {scopeNames(assignment(d))}</small><small>{new Date(d.created).toLocaleDateString('de-DE')}</small></button></div>)}{!filtered.length&&<div className="doc-empty">Keine Dokumente gefunden. Lade Lieferscheine, Nachweise oder Prüfprotokolle hoch.</div>}</div>
 {selectedDocument&&<div className="modalback doc-modalback" onClick={()=>setSelected(null)}><div className="doc-dialog" onClick={e=>e.stopPropagation()}><div className="doc-dialog-head"><div><strong>{selectedDocument.name}</strong><small>{selectedDocument.kind}</small></div><div className="doc-dialog-actions"><button onClick={()=>setEdit({...selectedDocument})}>Bearbeiten</button><button onClick={()=>download(selectedDocument)} title="Original herunterladen"><Download size={18}/></button><button className="danger" onClick={()=>remove(selectedDocument)} title="Löschen"><Trash2 size={18}/></button><button onClick={()=>setSelected(null)} title="Schließen"><X size={20}/></button></div></div><DocumentMedia url={selectedUrl} blob={selectedDocument.original} name={selectedDocument.name} mime={selectedDocument.mime}/><div className="doc-foot"><span>{scopeNames(assignment(selectedDocument))} · {selectedDocument.description||'Keine Beschreibung'}</span><a href={selectedUrl||undefined} target="_blank" rel="noreferrer"><ExternalLink size={15}/> Separat öffnen</a></div></div></div>}
 {edit&&<GuardedDialog value={edit} onDiscard={()=>setEdit(null)}>{requestClose=><form className="modal small" onClick={e=>e.stopPropagation()} onSubmit={e=>{e.preventDefault();save()}}><div className="modal-head"><h2>Dokument bearbeiten</h2><button type="button" aria-label="Schließen" onClick={requestClose}><X size={20}/></button></div><label>Dateiname<input required value={edit.name} onChange={e=>setEdit({...edit,name:e.target.value})}/></label><label>Dokumentart<select value={edit.kind} onChange={e=>setEdit({...edit,kind:e.target.value})}>{kinds.map(k=><option key={k}>{k}</option>)}</select></label>{assignmentButton(assignment(edit),value=>setEdit(assignDocumentScope(edit,value.partIds,value.buildingIds)))}<label>QS-Ablagekategorie<select value={edit.archiveCategoryId||''} onChange={e=>setEdit({...edit,archiveCategoryId:e.target.value})}><option value="">Noch nicht zugeordnet</option>{categoryLabels.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label><label>Beschreibung<textarea value={edit.description} onChange={e=>setEdit({...edit,description:e.target.value})}/></label><div className="modal-actions"><button type="button" onClick={requestClose}>Abbrechen</button><button className="primary" type="submit">Speichern</button></div></form>}</GuardedDialog>}
 {preview&&<div className="modalback doc-modalback" onClick={event=>{if(event.target===event.currentTarget)setPreview(null)}}>
  <div className="doc-dialog" role="dialog" aria-modal="true" aria-label="Dokumentvorschau">
   <div className="doc-dialog-head"><div><strong>{preview.name}</strong><small>Vorschau vor dem Import</small></div>
    <div className="doc-dialog-actions"><button type="button" onClick={()=>setPreview(null)} aria-label="Schließen"><X size={20}/></button></div>
   </div>
   <DocumentMedia url={previewUrl} blob={preview} name={preview.name} mime={preview.type}/><div className="doc-foot"><a href={previewUrl||undefined} target="_blank" rel="noreferrer"><ExternalLink size={15}/> Separat öffnen</a></div>
  </div>
 </div>}
 {picker&&<AccountingTreePicker title="Bauwerke / Bauteile auswählen" nodes={scopeTree(buildings,parts)}
  selected={[...picker.assignment.buildingIds.map(id=>'building:'+id),...picker.assignment.partIds.map(id=>'part:'+id)]}
  onClose={()=>setPicker(null)} onApply={keys=>{
   picker.apply({buildingIds:keys.filter(key=>key.startsWith('building:')).map(key=>key.slice(9)),
    partIds:keys.filter(key=>key.startsWith('part:')).map(key=>key.slice(5))});
   setPicker(null);
  }}/>}

 </section>
}
