import {liveQuery} from 'dexie';
import {useEffect,useState} from 'react';
import {syncDatabase,type SyncStatus} from './syncFolder';

export default function ProjectSyncBadge({projectId}:{projectId:string}){
 const [rows,setRows]=useState<SyncStatus[]>([]);
 useEffect(()=>{
  const sub=liveQuery(async()=>{
   const statuses=await syncDatabase.status.where('projectId').equals(projectId).toArray();
   if(statuses.some(item=>item.method!=='packet'))return statuses;
   const link=await syncDatabase.links.get(projectId);
   if(link?.lastSynced)statuses.push({id:'older',projectId,date:link.lastSynced,method:link.target.kind,activity:'check'});
   return statuses;
  }).subscribe({next:setRows,error:()=>setRows([])});
  return()=>sub.unsubscribe();
 },[projectId]);
 const conflict=rows.some(item=>item.conflict);
 const last=rows.filter(item=>item.date).sort((a,b)=>b.date!-a.date!)[0];
 if(!last&&!conflict)return null;
 const label=last?.method==='folder'?(last.activity==='write'?'Lokal in Ordner geschrieben':'Lokaler Ordner geprüft'):
  last?.method==='onedrive'?'Mit OneDrive abgeglichen':last?.activity==='export'?'Paket exportiert':'Paket übernommen';
 return <small className="project-sync-badge" data-conflict={conflict}>
  {conflict&&<strong>Abgleichkonflikt offen</strong>}
  {last&&<span>{label} · {new Date(last.date!).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short'})}</span>}
 </small>;
}
