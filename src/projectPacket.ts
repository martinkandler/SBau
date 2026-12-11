import {syncDatabase,type PortableCommit} from './syncFolder';
import {captureProject,difference,hashBytes,isRow,recordKey,referencedFiles,storeChanges,validRecord,type Snapshot} from './syncRecords';
import {mergeSnapshots,resolveFieldNumbers,type ResolveConflicts} from './projectSync';

const format='sbau.akte-paket-1';
const maxHeaderSize=64*1024*1024;
const hashPattern=/^[a-f0-9]{64}$/;
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
type PacketHeader={format:typeof format;commit:PortableCommit;media:{hash:string;size:number}[]};

async function snapshot(id:string|undefined,projectId:string):Promise<Snapshot>{
 const chain:PortableCommit[]=[];
 const visited=new Set<string>();
 while(id){
  if(visited.has(id))throw Error('Ungültiger Verlauf der Änderungsdateien.');
  visited.add(id);
  const commit=await syncDatabase.portable.get(id);
  if(!commit||commit.projectId!==projectId)throw Error('Der Ausgangsstand fehlt. Bitte zuerst die dazugehörige frühere Änderungsdatei übernehmen.');
  chain.push(commit);id=commit.base;
 }
 const result:Snapshot=new Map();
 for(const commit of chain.reverse())for(const {key,value} of commit.changes){
  if(value)result.set(key,value);else result.delete(key);
 }
 return result;
}

async function remember(commit:PortableCommit){
 await syncDatabase.transaction('rw',syncDatabase.portable,syncDatabase.packetHeads,async()=>{
  await syncDatabase.portable.put(commit);
  await syncDatabase.packetHeads.put({projectId:commit.projectId,id:commit.id});
 });
}

export async function exportPacket(projectId:string,complete:boolean){
 const local=await captureProject(projectId);
 if(!local.exists)throw Error('Das Projekt ist nicht verfügbar.');
 const base=complete?undefined:(await syncDatabase.packetHeads.get(projectId))?.id;
 if(!complete&&!base)throw Error('Erstelle zuerst ein vollständiges Projektpaket für den gemeinsamen Ausgangsstand.');
 const previous=await snapshot(base,projectId);
 const changes=difference(previous,local.state);
 if(!changes.length)return;
 const commit:PortableCommit={id:crypto.randomUUID(),projectId,base,changes};
 const existingFiles=referencedFiles([...previous.values()]);
 const media=[...referencedFiles(changes.map(change=>change.value)).values()].filter(ref=>!existingFiles.has(ref.hash)).map(({hash,size})=>({hash,size}));
 const header=new TextEncoder().encode(JSON.stringify({format,commit,media}));
 if(header.byteLength>maxHeaderSize)throw Error('Der Projektstand enthält für ein einzelnes Paket zu viele Datensätze.');
 const prefix=new ArrayBuffer(4);
 new DataView(prefix).setUint32(0,header.byteLength);
 const blobs=media.map(({hash})=>{
  const blob=local.files.get(hash);
  if(!blob)throw Error('Eine Projektdatei fehlt.');
  return blob;
 });
 const file=new Blob([prefix,header,...blobs],{type:'application/octet-stream'});
 const project=local.state.get(recordKey('projects',projectId));
 const name=String(project?.name||'Projekt').replace(/[^a-z0-9äöüß_-]/gi,'_').slice(0,72);
 return {commit,file,name:name+(complete?'_Projekt_':'_Aenderungen_')+commit.id.slice(0,8)+'.sbauakte-paket',fileCount:media.length};
}

export const setExportedPacket=remember;

export async function readPacket(file:Blob){
 const prefix=await file.slice(0,4).arrayBuffer();
 if(prefix.byteLength!==4)throw Error('Das Projektpaket ist unvollständig.');
 const size=new DataView(prefix).getUint32(0);
 if(!size||size>maxHeaderSize||size+4>file.size)throw Error('Ungültiger Kopf der Änderungsdatei.');
 let raw:unknown;
 try{raw=JSON.parse(await file.slice(4,4+size).text())}
 catch{throw Error('Ungültiges Projektpaket.')}
 if(!isRow(raw)||raw.format!==format||!isRow(raw.commit)||!Array.isArray(raw.media))throw Error('Unbekanntes Format des Projektpakets.');
 const {id,projectId,base,changes}=raw.commit;
 if(typeof id!=='string'||!uuid.test(id)||typeof projectId!=='string'||!projectId||
  (base!==undefined&&(typeof base!=='string'||!uuid.test(base)||base===id))||!Array.isArray(changes))throw Error('Ungültiger Projektstand im Paket.');
 const keys=new Set<string>();
 for(const change of changes){
  if(!isRow(change)||typeof change.key!=='string'||keys.has(change.key)||!validRecord(change.key,change.value,projectId))throw Error('Das Paket enthält ungültige Datensätze.');
  keys.add(change.key);
 }
 const refs=referencedFiles(changes.map(change=>change.value));
 const files=new Map<string,{offset:number;size:number}>();
 let cursor=4+size;
 for(const entry of raw.media){
  if(!isRow(entry)||typeof entry.hash!=='string'||!hashPattern.test(entry.hash)||typeof entry.size!=='number'||
   !Number.isSafeInteger(entry.size)||entry.size<0||files.has(entry.hash)||refs.get(entry.hash)?.size!==entry.size||cursor+entry.size>file.size){
   throw Error('Das Paket enthält unvollständige oder ungültige Dateien.');
  }
  files.set(entry.hash,{offset:cursor,size:entry.size});cursor+=entry.size;
 }
 if(cursor!==file.size)throw Error('Das Projektpaket ist unvollständig.');
 return {header:raw as unknown as PacketHeader,files,source:file};
}

export async function importPacket(packet:Awaited<ReturnType<typeof readPacket>>,expectedProject:string|undefined,resolve:ResolveConflicts){
 const {header,files,source}=packet;
 const {commit}=header;
 if(expectedProject&&commit.projectId!==expectedProject)throw Error('Die Datei gehört zu einem anderen Projekt.');
 const known=await syncDatabase.portable.get(commit.id);
 if(known&&JSON.stringify(known)!==JSON.stringify(commit))throw Error('Die Paketkennung gehört bereits zu einem anderen Stand.');
 const base=await snapshot(commit.base,commit.projectId);
 const baseFiles=referencedFiles([...base.values()]);
 for(const hash of referencedFiles(commit.changes.map(change=>change.value)).keys()){
  if(!baseFiles.has(hash)&&!files.has(hash))throw Error('Im Paket fehlen neue Projektdateien.');
 }
 const incoming=new Map(base);
 for(const {key,value} of commit.changes){if(value)incoming.set(key,value);else incoming.delete(key)}
 if(!incoming.has(recordKey('projects',commit.projectId)))throw Error('Das Paket enthält keinen vollständigen Projektstand.');
 const local=await captureProject(commit.projectId);
 if(known&&local.exists)return {projectId:commit.projectId,duplicate:true,reassigned:0};
 if(commit.base&&!local.exists)throw Error('Bitte zuerst ein vollständiges Projektpaket auf diesem Gerät öffnen.');
 const merged=local.exists?await mergeSnapshots(base,local.state,incoming,resolve,['Auf diesem Gerät','In der Änderungsdatei']):new Map(incoming);
 const reassigned=resolveFieldNumbers(commit.projectId,merged,incoming);
 const importedFiles=new Map<string,Blob>();
 await storeChanges(commit.projectId,local,merged,async ref=>{
  const existing=local.files.get(ref.hash);
  if(existing?.size===ref.size)return existing;
  const cached=importedFiles.get(ref.hash);
  if(cached?.size===ref.size)return cached;
  const range=files.get(ref.hash);
  if(!range)throw Error('Eine Originaldatei aus dem Ausgangsstand fehlt auf diesem Gerät. Bitte ein vollständiges Projektpaket übernehmen.');
  // Persist an independent file instead of a view into the selected package.
  const bytes=await source.slice(range.offset,range.offset+range.size).arrayBuffer();
  if(bytes.byteLength!==ref.size||await hashBytes(bytes)!==ref.hash)throw Error('Eine Projektdatei im Paket ist beschädigt. Das Paket wurde nicht übernommen.');
  const blob=new Blob([bytes],{type:ref.type});
  importedFiles.set(ref.hash,blob);
  return blob;
 },true);
 await remember(commit);
 return {projectId:commit.projectId,duplicate:false,reassigned};
}
