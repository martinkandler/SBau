import {useState} from 'react';
import {RotateCcw,Trash2,X} from 'lucide-react';
import {db,projectDataTables,type Project} from './db';
import {confirmDialog,notify,showError} from './dialogs';
import GuardedDialog from './GuardedDialog';
import {withLoading} from './LoadingIndicator';
import {syncDatabase} from './syncFolder';

async function deleteLocalProject(id:string){
 const tables=projectDataTables.map(name=>db[name]);
 await db.transaction('rw',[db.projects,...tables],async()=>{
  if(!(await db.projects.get(id))?.deleted)throw Error('Das Projekt befindet sich nicht mehr im Papierkorb.');
  for(const table of tables)await table.where('projectId').equals(id).delete();
  await db.projects.delete(id);
 });
 await syncDatabase.transaction('rw',[syncDatabase.links,syncDatabase.packetHeads,syncDatabase.portable,syncDatabase.status],async()=>{
  await syncDatabase.links.delete(id);
  await syncDatabase.packetHeads.delete(id);
  await syncDatabase.portable.where('projectId').equals(id).delete();
  await syncDatabase.status.where('projectId').equals(id).delete();
 });
 localStorage.removeItem('sbau.akte-document-kinds-0395-'+id);
}

export default function ProjectTrash({projects,onChange,onClose}:{
 projects:Project[];onChange:()=>Promise<void>;onClose:()=>void;
}){
 const [busy,setBusy]=useState(false);
 const restore=async(project:Project)=>{
  setBusy(true);
  try{
   const restored=await db.projects.where('id').equals(project.id).filter(item=>!!item.deleted).modify({deleted:false});
   if(!restored)throw Error('Das Projekt befindet sich nicht mehr im Papierkorb.');
   await onChange();
  }catch(error){showError(String(error))}
  finally{setBusy(false)}
 };
 const remove=async(project:Project)=>{
  setBusy(true);
  try{
   if(!await confirmDialog(`„${project.name}“ mit allen zugehörigen Daten endgültig von diesem Gerät löschen? Sicherungsdateien und Kopien in verbundenen Ordnern bleiben erhalten.`,{confirmLabel:'Endgültig löschen'}))return;
   const remove=()=>deleteLocalProject(project.id);
   await withLoading(async()=>{
    if(navigator.locks)await navigator.locks.request('sbau-akte-projektsync-'+project.id,remove);
    else await remove();
   });
   notify('Projekt endgültig von diesem Gerät gelöscht.','success');
  }catch(error){showError(String(error))}
  finally{try{await onChange()}catch(error){showError(String(error))}finally{setBusy(false)}}
 };

 return <GuardedDialog disabled={busy} onDiscard={onClose}>{close=>
  <div className="modal project-trash" role="dialog" aria-modal="true" aria-labelledby="project-trash-title">
   <div className="modal-head">
    <h2 id="project-trash-title">Papierkorb</h2>
    <button type="button" aria-label="Papierkorb schließen" autoFocus onClick={close} disabled={busy}><X size={20}/></button>
   </div>
   {projects.length?<ul className="project-trash-list">
    {projects.map(project=><li key={project.id}>
     <div><strong>{project.name}</strong>{(project.shortName||project.costCenter)&&<small>{[project.shortName,project.costCenter].filter(Boolean).join(' · ')}</small>}</div>
     <div className="project-trash-actions">
      <button type="button" onClick={()=>void restore(project)} disabled={busy}><RotateCcw size={15}/> Wiederherstellen</button>
      <button type="button" className="danger" onClick={()=>void remove(project)} disabled={busy}><Trash2 size={15}/> Endgültig löschen</button>
     </div>
    </li>)}
   </ul>:<p>Der Papierkorb ist leer.</p>}
  </div>
 }</GuardedDialog>;
}
