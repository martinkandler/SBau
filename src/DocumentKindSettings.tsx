import {showError} from './dialogs';
import {useEffect,useState} from 'react';
import {Plus,Trash2,FileCog} from 'lucide-react';
import {db,uid,type DocumentKind} from './db';
export const defaultKinds=['Abnahmeprotokoll', 'Arbeitsanweisung', 'Datenblatt', 'Eigenüberwachung', 'Herstellerbescheinigung', 'Konformitätserklärung', 'Leistungserklärung', 'Lieferschein', 'Materialfreigabe', 'Materialnachweis', 'Messprotokoll', 'Montageanweisung', 'Prüfbericht', 'Prüfprotokoll', 'Schweißanweisung (WPS)', 'Sonstiges Dokument', 'Sonstiges Protokoll', 'Stahlliste', 'Statik', 'Übereinstimmungserklärung', 'Vermessung', 'Werkzeichnung'];
export const legacyDocumentKindsInitialized=(projectId:string)=>localStorage.getItem('sbau.akte-document-kinds-0395-'+projectId)==='1';
export async function loadDocumentKinds(projectId:string){
 let kinds=await db.documentKinds.where('projectId').equals(projectId).toArray();
 // Once per project: replace obsolete defaults, retaining custom types and types in use.
 const project=await db.projects.get(projectId);
 if(!project?.documentKindsInitialized&&!legacyDocumentKindsInitialized(projectId)){
  const legacyDefaults=['Bewehrungsplan','Schalplan','Detailplan','Lieferschein','Betonlieferschein','Prüfprotokoll','Materialnachweis','Leistungserklärung','CE-Dokument','Abnahmeprotokoll','Sonstiges'];
  const existingDocs=await db.documents.where('projectId').equals(projectId).toArray();
  const used=new Set(existingDocs.map(d=>d.kind));
  const existing=new Set(kinds.map(k=>k.name.toLocaleLowerCase('de')));
  await db.transaction('rw',db.documentKinds,db.projects,async()=>{
   if((await db.projects.get(projectId))?.documentKindsInitialized)return;
   for(const kind of kinds){if(legacyDefaults.includes(kind.name)&&!defaultKinds.includes(kind.name)){
    if(used.has(kind.name))await db.documentKinds.update(kind.id,{archived:true});
    else await db.documentKinds.delete(kind.id);
   }}
   for(const name of defaultKinds){if(!existing.has(name.toLocaleLowerCase('de')))await db.documentKinds.add({id:uid(),projectId,name});}
   await db.projects.update(projectId,{documentKindsInitialized:true});
  });
  kinds=await db.documentKinds.where('projectId').equals(projectId).toArray();
 }
 return kinds.sort((a,b)=>a.name.localeCompare(b.name,'de'));
}
export default function DocumentKindSettings({projectId}:{projectId:string}){const [items,setItems]=useState<DocumentKind[]>([]),[newName,setNewName]=useState('');const refresh=async()=>setItems(await loadDocumentKinds(projectId));useEffect(()=>{void refresh()},[projectId]);const add=async()=>{const name=newName.trim();if(!name||items.some(k=>k.name.toLowerCase()===name.toLowerCase()))return showError('Name fehlt oder ist bereits vorhanden');await db.documentKinds.add({id:uid(),projectId,name});setNewName('');await refresh()};const rename=async(item:DocumentKind,name:string)=>{if(!name.trim()||items.some(k=>k.id!==item.id&&k.name.toLowerCase()===name.trim().toLowerCase()))return showError('Ungültiger oder doppelter Name');await db.transaction('rw',db.documentKinds,db.documents,async()=>{await db.documentKinds.update(item.id,{name:name.trim()});await db.documents.where('projectId').equals(projectId).filter(d=>d.kind===item.name).modify({kind:name.trim()})});await refresh()};const remove=async(item:DocumentKind)=>{const count=await db.documents.where('projectId').equals(projectId).filter(d=>d.kind===item.name).count();if(count){await db.documentKinds.update(item.id,{archived:true});showError(`${count} Dokumente verwenden diese Art. Sie wurde archiviert statt gelöscht.`)}else{await db.documentKinds.delete(item.id)}await refresh()};return <div className="structure settings-panel document-kind-settings"><h3><FileCog size={18}/> Dokumentenarten</h3><p>Dokumentenarten bearbeiten, hinzufügen und archivieren. Verwendete Arten werden nicht gelöscht.</p><div className="structure-grid">{items.filter(i=>!i.archived).sort((a,b)=>a.name.localeCompare(b.name,'de')).map(i=><div className="structure-card document-kind-row" key={i.id}><input aria-label="Dokumentart" defaultValue={i.name} key={i.name} onBlur={e=>{if(e.target.value!==i.name)void rename(i,e.target.value)}}/><button onClick={()=>void remove(i)} aria-label={i.name+" löschen oder archivieren"} title="Löschen oder archivieren"><Trash2 size={16}/></button></div>)}</div><div className="structure-actions"><input aria-label="Neue Dokumentenart" placeholder="Neue Dokumentenart" value={newName} onChange={e=>setNewName(e.target.value)}/><button onClick={()=>void add()}><Plus size={16}/> Hinzufügen</button></div></div>}
