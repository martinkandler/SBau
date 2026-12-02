import {useEffect,useRef,useState} from 'react';
import {CloudDownload,FolderSync,Link2,RefreshCw} from 'lucide-react';
import {notify,requestText,showError} from './dialogs';
import {localFolderStore,authorizeFolder,chooseFolder,supportsSyncFolder,syncDatabase,type SyncTarget,type SyncLink} from './syncFolder';
import {readProjectHistory,syncProject,SyncCancelled,type ResolveConflicts,type SyncConflict} from './projectSync';
import {connectMicrosoft,graphFolder,graphStore,microsoftConfigured} from './syncOneDrive';

const recordLabels:Record<string,string>={
 projects:'Projekt',buildings:'Bauwerk',parts:'Bauteil',plans:'Plan',planRevisions:'Planrevision',
 photos:'Foto',documents:'Qualitätsnachweis',lvPositions:'LV-Position',accountingEntries:'Leistung',
 accountingSheets:'Abrechnungszettel',accountingDrafts:'Leistungsentwurf',partChecks:'Nachweisstatus',
 asBuilt:'Bestandsänderung',fieldCounters:'Feldaufmaßnummer',planAreas:'Planmarkierung',
};
const displayValue=(value:unknown):string=>{
 if(value===undefined||value===null||value==='')return '–';
 if(typeof value==='object')return JSON.stringify(value);
 return String(value);
};
function conflictPreview(item:SyncConflict,side:'left'|'right'){
 const value=item[side];
 if(!value)return 'Datensatz entfernt';
 const other=item[side==='left'?'right':'left'];
 return Object.entries(value).filter(([key,field])=>!['id','projectId','updated','created'].includes(key)
  &&JSON.stringify(field)!==JSON.stringify(other?.[key])).map(([key,field])=>key+': '+displayValue(field)).join('\n')||'Datensatz vorhanden';
}

type Decision={items:SyncConflict[];labels:[string,string];finish:(choice:Map<string,'left'|'right'>|null)=>void};
function ConflictForm({decision}:{decision:Decision}){
 const [choices,setChoices]=useState<Map<string,'left'|'right'>>(new Map());
 return <div className="modal sync-conflicts" role="dialog" aria-modal="true" aria-labelledby="sync-conflict-title">
  <h2 id="sync-conflict-title">Unterschiedliche Projektstände</h2>
  <p>Wähle für jeden betroffenen Datensatz die Fassung, die im gemeinsamen Projektstand gelten soll.</p>
  {decision.items.map((item,index)=><fieldset key={item.key}>
   <legend>{recordLabels[item.key.split(':')[0]]||'Datensatz'} · {String(item.left?.name||item.right?.name||item.left?.oz||item.right?.oz||item.key.slice(item.key.indexOf(':')+1))}</legend>
   {(['left','right'] as const).map((side,i)=><label key={side}>
    <input type="radio" name={'sync-conflict-'+index} checked={choices.get(item.key)===side} onChange={()=>setChoices(current=>new Map(current).set(item.key,side))}/>
    <strong>{decision.labels[i]}</strong><pre>{conflictPreview(item,side)}</pre>
   </label>)}
  </fieldset>)}
  <div className="modal-actions"><button type="button" onClick={()=>decision.finish(null)}>Abgleich abbrechen</button>
   <button type="button" className="primary" disabled={choices.size!==decision.items.length} onClick={()=>decision.finish(choices)}>Auswahl übernehmen</button></div>
 </div>;
}

export default function ProjectSyncControls({projectId,onSynced}:{projectId?:string;onSynced:(id:string)=>Promise<void>}){
 const [link,setLink]=useState<SyncLink>();
 const [stage,setStage]=useState('');
 const [decision,setDecision]=useState<Decision|null>(null);
 const running=useRef(false);
 useEffect(()=>{
  let active=true;
  if(projectId)void syncDatabase.links.get(projectId).then(value=>{if(active)setLink(value)},error=>showError(String(error)));
  return()=>{active=false};
 },[projectId]);

 const resolve:ResolveConflicts=(items,labels)=>new Promise(resolvePromise=>setDecision({items,labels,finish:choice=>{
  setDecision(null);resolvePromise(choice);
 }}));
 const perform=async(getTarget:()=>Promise<SyncTarget|undefined>)=>{
  if(running.current)return;
  running.current=true;
  try{
   const target=await getTarget();
   if(!target)return;
   setStage('Projektordner vorbereiten …');
   if(target.kind==='folder')await authorizeFolder(target.folder);
   const store=target.kind==='folder'?localFolderStore(target.folder):graphStore(target.folder);
   const id=projectId||(await readProjectHistory(store)).projectId;
   const run=async()=>{
    const existing=id?await syncDatabase.links.get(id):undefined;
    const sameTarget=existing?.target.kind==='folder'&&target.kind==='folder'?
     await existing.target.folder.isSameEntry(target.folder):
     existing?.target.kind==='onedrive'&&target.kind==='onedrive'&&existing.target.folder.driveId===target.folder.driveId&&existing.target.folder.itemId===target.folder.itemId;
    const result=await syncProject({store,projectId:id,previousHead:sameTarget?existing?.head:undefined,resolve,progress:setStage});
    const updated={projectId:result.projectId,target,head:result.head,lastSynced:Date.now()};
    await syncDatabase.links.put(updated);
    setLink(updated);
    await onSynced(result.projectId);
    notify(`Abgleich abgeschlossen. ${result.uploadedFiles} neue Dateien, ${result.writtenRecords} gesendete und ${result.receivedRecords} übernommene Datensätze.`+
     (result.reassignedFieldNumbers?` Neu vergebene Feldaufmaßnummern wegen Mehrfachvergabe: ${result.reassignedFieldNumbers}.`:''),'success');
   };
   if(navigator.locks)await navigator.locks.request('sbau-akte-projektsync-'+(id||'import'),run);
   else await run();
  }catch(error){
   if(!(error instanceof SyncCancelled)&&!(error instanceof DOMException&&error.name==='AbortError'))showError(error instanceof Error?error.message:String(error));
  }finally{setStage('');running.current=false}
 };
 const selectLocal=()=>perform(async()=>({kind:'folder',folder:await chooseFolder()}));
 const selectOneDrive=()=>perform(async()=>{
  if(!await connectMicrosoft())return;
  const url=await requestText('OneDrive-Projektordner verbinden','Freigabelink des Ordners');
  return url?{kind:'onedrive',folder:await graphFolder(url)}:undefined;
 });
 const localSupported=supportsSyncFolder();
 const cloudConfigured=microsoftConfigured();
 if(!projectId&&!localSupported&&!cloudConfigured)return null;
 const folderName=link?.target.folder.name;
 return <>
  {projectId?<section className="settings-panel project-sync-panel">
   <h3><FolderSync size={18}/> Projektsicherung und Abgleich</h3>
   {link?<p>Projektordner: <strong>{folderName}</strong>{link.lastSynced&&<> · Letzter Abgleich {new Date(link.lastSynced).toLocaleString('de-DE')}</>}</p>:
    <p>Wähle einen eigenen Ordner für dieses Projekt. Für gemeinsamen Abgleich benötigen die beteiligten Konten Zugriff auf denselben Ordner.</p>}
   <div className="settings-list">
    {link&&<button className="primary" type="button" onClick={()=>void perform(async()=>link.target)}><RefreshCw size={16}/> Jetzt abgleichen</button>}
    {localSupported&&<button type="button" onClick={()=>void selectLocal()}><Link2 size={16}/> {link?'Anderen Ordner verbinden':'Lokalen Ordner verbinden'}</button>}
    {cloudConfigured&&<button type="button" onClick={()=>void selectOneDrive()}><Link2 size={16}/> OneDrive verbinden</button>}
   </div>
   {!localSupported&&!cloudConfigured&&<p>Für dieses Gerät muss die OneDrive-Verbindung durch die Firmen-IT eingerichtet sein.</p>}
  </section>:<div className="sync-start-actions">
   {localSupported&&<button type="button" onClick={()=>void selectLocal()}><CloudDownload size={17}/> Projektordner öffnen</button>}
   {cloudConfigured&&<button type="button" onClick={()=>void selectOneDrive()}><CloudDownload size={17}/> Aus OneDrive öffnen</button>}
  </div>}
  {stage&&<div className="modalback">{decision?<ConflictForm key={decision.labels.join(':')} decision={decision}/>:
   <div className="modal small" role="dialog" aria-modal="true" aria-label="Projektabgleich"><h2>Projektabgleich</h2><p role="status">{stage}</p></div>}
  </div>}
 </>;
}
