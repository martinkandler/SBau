import {useLoadingIndicator} from './LoadingIndicator';
import {createPortal} from 'react-dom';
import {exportPacket,importPacket,readPacket,setExportedPacket} from './projectPacket';
import {downloadBlob,projectExportName} from './pdfExport';
import {useEffect,useRef,useState} from 'react';
import {CloudDownload,FolderSync,Link2,RefreshCw} from 'lucide-react';
import {confirmDialog,notify,requestText,showError} from './dialogs';
import {localFolderStore,authorizeFolder,chooseFolder,supportsSyncFolder,syncDatabase,type SyncTarget,type SyncLink,type SyncStatus} from './syncFolder';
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

export default function ProjectSyncControls({shortName,projectId,onSynced,onImportBackup,panel}:{shortName?:string;panel?:HTMLElement|null;projectId?:string;onSynced:(id:string)=>Promise<void>;onImportBackup?:(file:File)=>void}){
 const [ready,setReady]=useState(false);
 const [link,setLink]=useState<SyncLink>();
 const [packetReady,setPacketReady]=useState(false);
 const [syncing,setSyncing]=useState(false);
 const [stage,setStage]=useState('');
 const [decision,setDecision]=useState<Decision|null>(null);
 const running=useRef(false);
 useLoadingIndicator(!!stage&&!decision);
 useEffect(()=>{
  let active=true;
  if(projectId)void Promise.all([syncDatabase.links.get(projectId),syncDatabase.packetHeads.get(projectId)]).then(([value,head])=>{
   if(active){setLink(value);setPacketReady(!!head);setReady(true)}
  },error=>{if(active){setReady(true);showError(String(error))}});
  return()=>{active=false};
 },[projectId]);

 const resolve:ResolveConflicts=(items,labels)=>new Promise(resolvePromise=>setDecision({items,labels,finish:choice=>{
  setDecision(null);resolvePromise(choice);
 }}));
 const savedStatus=async(id:string,method:SyncStatus['method'],activity?:SyncStatus['activity'],conflict?:boolean)=>{
  const key=id+':'+method;
  const before=await syncDatabase.status.get(key);
  await syncDatabase.status.put({id:key,projectId:id,method,activity:activity??before?.activity,date:activity?Date.now():before?.date,conflict:conflict??before?.conflict});
 };
 const resolveFor=(id:string|undefined,method:SyncStatus['method']):ResolveConflicts=>async(items,labels)=>{
  if(id)await savedStatus(id,method,undefined,true);
  return resolve(items,labels);
 };
 const lock=(id:string,action:()=>Promise<void>)=>navigator.locks?
  navigator.locks.request('sbau-akte-projektsync-'+id,action):action();
 const packetAction=async(action:()=>Promise<void>)=>{
  if(running.current)return;
  running.current=true;setStage('Projektpaket verarbeiten …');
  try{await action()}
  catch(error){if(!(error instanceof SyncCancelled))showError(error instanceof Error?error.message:String(error))}
  finally{running.current=false;setStage('')}
 };
 const publishPacket=(complete:boolean)=>packetAction(async()=>{
  if(!projectId)return;
  await lock(projectId,async()=>{
   if(complete&&packetReady&&!await confirmDialog('Neues vollständiges Projektpaket erstellen? Auf den anderen Geräten muss dieses Paket als neuer Ausgangsstand übernommen werden.'))return;
   const result=await exportPacket(projectId,complete);
   if(!result){notify('Seit dem letzten Paket gibt es keine Änderungen.');return}
   downloadBlob(result.file,projectExportName(result.name,shortName));
   await setExportedPacket(result.commit);
   await savedStatus(projectId,'packet','export');
   setPacketReady(true);
   notify(complete?'Projektpaket erstellt. Lege es in OneDrive ab und öffne es auf dem anderen Gerät.':`Änderungsdatei erstellt. ${result.commit.changes.length} geänderte Datensätze, ${result.fileCount} neue Dateien.`,'success');
  });
 });
 const receivePacket=(file:File)=>packetAction(async()=>{
  const packet=await readPacket(file);
  const {header}=packet;
  await lock(header.commit.projectId,async()=>{
   const result=await importPacket(packet,projectId,resolveFor(header.commit.projectId,'packet'));
   if(result.duplicate){notify('Dieses Paket wurde auf diesem Gerät bereits übernommen.');return}
   await savedStatus(result.projectId,'packet','import',false);
   setPacketReady(true);
   await onSynced(result.projectId);
   notify('Projektpaket übernommen.'+(result.reassigned?` Feldaufmaßnummern neu vergeben: ${result.reassigned}.`:''),'success');
  });
 });
 const packetInput=(label:string)=><label className="sync-file-button">{label}
  <input type="file" onChange={event=>{
   const file=event.target.files?.[0];event.target.value='';
   if(file)void receivePacket(file);
  }}/></label>;
 const perform=async(getTarget:()=>Promise<SyncTarget|undefined>)=>{
  if(running.current)return;
  running.current=true;
  try{
   const target=await getTarget();
   if(!target)return;
   setSyncing(true);
   setStage('Projektordner vorbereiten …');
   if(target.kind==='folder')await authorizeFolder(target.folder);
   const store=target.kind==='folder'?localFolderStore(target.folder):graphStore(target.folder);
   const id=projectId||(await readProjectHistory(store)).projectId;
   const run=async()=>{
    const existing=id?await syncDatabase.links.get(id):undefined;
    const sameTarget=existing?.target.kind==='folder'&&target.kind==='folder'?
     await existing.target.folder.isSameEntry(target.folder):
     existing?.target.kind==='onedrive'&&target.kind==='onedrive'&&existing.target.folder.driveId===target.folder.driveId&&existing.target.folder.itemId===target.folder.itemId;
    const result=await syncProject({store,projectId:id,previousHead:sameTarget?existing?.head:undefined,resolve:resolveFor(id,target.kind),progress:setStage});
    const updated={projectId:result.projectId,target,head:result.head,lastSynced:Date.now()};
    await syncDatabase.links.put(updated);
    if(target.kind==='folder')await savedStatus(result.projectId,'folder',result.writtenRecords||result.uploadedFiles?'write':'check',false);
    else await savedStatus(result.projectId,'onedrive','check',false);
    setLink(updated);
    await onSynced(result.projectId);
    notify(`Abgleich abgeschlossen. ${result.uploadedFiles} neue Dateien, ${result.writtenRecords} gesendete und ${result.receivedRecords} übernommene Datensätze.`+
     (result.reassignedFieldNumbers?` Neu vergebene Feldaufmaßnummern wegen Mehrfachvergabe: ${result.reassignedFieldNumbers}.`:''),'success');
   };
   await lock(id||'import',run);
  }catch(error){
   if(!(error instanceof SyncCancelled)&&!(error instanceof DOMException&&error.name==='AbortError'))showError(error instanceof Error?error.message:String(error));
  }finally{setSyncing(false);setStage('');running.current=false}
 };
 const selectLocal=()=>perform(async()=>({kind:'folder',folder:await chooseFolder()}));
 const selectOneDrive=()=>perform(async()=>{
  if(!await connectMicrosoft())return;
  const url=await requestText('OneDrive-Projektordner verbinden','Freigabelink des Ordners');
  return url?{kind:'onedrive',folder:await graphFolder(url)}:undefined;
 });
 const localSupported=supportsSyncFolder();
 const cloudConfigured=microsoftConfigured();

 const folderName=link?.target.folder.name;
 return <>
  {projectId&&<button type="button" className="primary sync-shortcut" aria-busy={syncing} aria-label={syncing?'Synchronisierung läuft':'Synchronisieren'} title="Mit lokalem Projektordner synchronisieren" disabled={!ready||!!stage} onClick={()=>{
   if(link?.target.kind==='folder')void perform(async()=>link.target);
   else if(localSupported)void selectLocal();
   else notify('Für den Abgleich auf diesem Gerät öffne die Projekteinstellungen und wähle unter „Abgleich über Dateien“ eine Änderungsdatei.');
  }}><RefreshCw size={17} aria-hidden="true"/></button>}
  {projectId?panel&&createPortal(<section className="settings-panel project-sync-panel">
   <h3><FolderSync size={18}/> Projektsicherung und Abgleich</h3>
   {link?<p>Projektordner: <strong>{folderName}</strong>{link.lastSynced&&<> · Letzter Abgleich {new Date(link.lastSynced).toLocaleString('de-DE')}</>}</p>:
    <p>Wähle einen eigenen Ordner für dieses Projekt. Für gemeinsamen Abgleich benötigen die beteiligten Konten Zugriff auf denselben Ordner.</p>}
   <div className="settings-list">
    {link&&<button className="primary" type="button" onClick={()=>void perform(async()=>link.target)}><RefreshCw size={16}/> Synchronisieren</button>}
    {localSupported&&<button type="button" onClick={()=>void selectLocal()}><Link2 size={16}/> {link?'Anderen Ordner verbinden':'Lokalen Ordner verbinden'}</button>}
    {cloudConfigured&&<button type="button" onClick={()=>void selectOneDrive()}><Link2 size={16}/> OneDrive verbinden</button>}
   </div>
   <h4>Abgleich über Dateien</h4>
   <p>Ein Projektpaket einmal auf dem anderen Gerät öffnen. Danach Änderungsdateien in der Reihenfolge übernehmen, in der sie erstellt wurden.</p>
   <div className="settings-list">
    <button type="button" onClick={()=>void publishPacket(true)}>Vollständiges Projektpaket erstellen</button>
    <button type="button" disabled={!packetReady} onClick={()=>void publishPacket(false)}>Änderungsdatei erstellen</button>
    {packetInput('Änderungsdatei übernehmen')}
   </div>
  </section>,panel):<details className="open-project-menu">
   <summary><CloudDownload size={17}/> Projekt öffnen</summary>
   <div className="open-project-options">
    <button type="button" onClick={()=>cloudConfigured?void selectOneDrive():notify('Der direkte OneDrive-Zugriff benötigt eine IT-Freigabe. Wähle für den Abgleich über die Dateien-App „Projektpaket oder Änderungsdatei“.')}>Aus OneDrive öffnen</button>
    {localSupported&&<button type="button" onClick={()=>void selectLocal()}>Lokalen Projektordner öffnen</button>}
    {packetInput('Projektpaket oder Änderungsdatei')}
    <label className="sync-file-button">Sicherungsdatei importieren<input type="file" accept=".json" onChange={event=>{
     const file=event.target.files?.[0];event.target.value='';
     if(file)onImportBackup?.(file);
    }}/></label>
   </div>
  </details>}
  {stage&&createPortal(<div className="modalback">{decision?<ConflictForm key={decision.labels.join(':')} decision={decision}/>:
   <div className="modal small" role="dialog" aria-modal="true" aria-label="Projektabgleich"><h2>Projektabgleich</h2><p role="status">{stage}</p></div>}
  </div>,document.body)}
 </>;
}
