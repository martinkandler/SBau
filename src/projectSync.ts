import type {SyncStore} from './syncFolder';
import {captureProject,difference,hashBlob,isRow,recordKey,referencedFiles,same,storeChanges,validRecord,type Delta,type Row,type Snapshot} from './syncRecords';

const version='sbau.akte-ordner-1';
const historyDirectory='staende';
const mediaDirectory='dateien';
const commitId=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
type Commit={format:typeof version;id:string;projectId:string;parents:string[];created:number;changes:Delta};
export type SyncConflict={key:string;left?:Row;right?:Row};
export type ResolveConflicts=(items:SyncConflict[],labels:[string,string])=>Promise<Map<string,'left'|'right'>|null>;

export class SyncCancelled extends Error{}

function parseCommit(value:unknown,id:string):Commit{
 if(!isRow(value)||value.format!==version||value.id!==id||typeof value.projectId!=='string'||!value.projectId||
  typeof value.created!=='number'||!Number.isFinite(value.created)||!Array.isArray(value.parents)||
  value.parents.some(parent=>typeof parent!=='string'||!commitId.test(parent)||parent===id)||
  new Set(value.parents).size!==value.parents.length||!Array.isArray(value.changes))throw Error('Ungültiger Projektstand im Ordner.');
 const projectId=value.projectId;
 const keys=new Set();
 for(const change of value.changes){
  if(!isRow(change)||typeof change.key!=='string'||keys.has(change.key)||!validRecord(change.key,change.value,projectId)){
   throw Error('Ein Projektstand enthält ungültige Datensätze.');
  }
  keys.add(change.key);
 }
 return value as Commit;
}

class History{
 private states=new Map<string,Snapshot>();
 readonly heads:Commit[];
 readonly projectId?:string;
 constructor(readonly commits:Map<string,Commit>){
  const first=commits.values().next().value;
  this.projectId=first?.projectId;
  const parents=new Set<string>();
  for(const commit of commits.values()){
   if(commit.projectId!==this.projectId)throw Error('Im Ordner liegen Stände verschiedener Projekte.');
   for(const parent of commit.parents){
    if(!commits.has(parent))throw Error('Ein früherer Projektstand fehlt. Warte, bis OneDrive den Ordner vollständig abgeglichen hat.');
    parents.add(parent);
   }
  }
  this.heads=[...commits.values()].filter(commit=>!parents.has(commit.id)).sort((a,b)=>a.created-b.created||a.id.localeCompare(b.id));
  const childCounts=new Map<string,number>();
  for(const commit of commits.values()){
   for(const parent of commit.parents)childCounts.set(parent,(childCounts.get(parent)||0)+1);
  }
  const queue=this.heads.map(commit=>commit.id);
  for(let index=0;index<queue.length;index++){
   for(const parent of commits.get(queue[index])!.parents){
    const count=childCounts.get(parent)!-1;
    childCounts.set(parent,count);
    if(!count)queue.push(parent);
   }
  }
  if(queue.length!==commits.size)throw Error('Ungültiger Verlauf der Projektstände.');
 }
 state(id:string):Snapshot{
  const cached=this.states.get(id);
  if(cached)return cached;
  const chain:Commit[]=[];
  let nextId=id;
  while(nextId&&!this.states.has(nextId)){
   const commit=this.commits.get(nextId);
   if(!commit)throw Error('Der zuletzt abgeglichene Projektstand fehlt im Ordner.');
   chain.push(commit);
   nextId=commit.parents[0];
  }
  const result=new Map(this.states.get(nextId));
  for(const commit of chain.reverse()){
   for(const {key,value} of commit.changes){
    if(value)result.set(key,value);
    else result.delete(key);
   }
  }
  this.states.set(id,result);
  return result;
 }
 commonBase(left:string[],right:string){
  const ancestors=(ids:string[])=>{
   const codes=new Map<string,number>(),queue=ids.map(id=>({id,depth:0}));
   for(let index=0;index<queue.length;index++){
    const {id,depth}=queue[index];
    if(codes.has(id))continue;
    codes.set(id,depth);
    for(const parent of this.commits.get(id)!.parents)queue.push({id:parent,depth:depth+1});
   }
   return codes;
  };
  const a=ancestors(left),b=ancestors([right]);
  const common=[...a.keys()].filter(id=>b.has(id)).sort((l,r)=>a.get(l)!+b.get(l)!-a.get(r)!-b.get(r)!||l.localeCompare(r))[0];
  return common?this.state(common):new Map();
 }
}

export async function readProjectHistory(store:SyncStore){
 const commits=new Map<string,Commit>();
 for(const name of await store.list(historyDirectory)){
  const id=name.endsWith('.json')?name.slice(0,-5):'';
  if(!commitId.test(id))continue;
  const blob=await store.read(historyDirectory,name);
  let payload:unknown;
  try{payload=JSON.parse(await blob.text())}
  catch{throw Error('Ein Projektstand ist noch unvollständig. Warte auf den OneDrive-Abgleich und versuche es erneut.')}
  commits.set(id,parseCommit(payload,id));
 }
 return new History(commits);
}

export async function mergeSnapshots(base:Snapshot,left:Snapshot,right:Snapshot,resolve:ResolveConflicts,labels:[string,string]){
 const merged:Snapshot=new Map();
 const conflicts:SyncConflict[]=[];
 for(const key of new Set([...base.keys(),...left.keys(),...right.keys()])){
  const start=base.get(key),a=left.get(key),b=right.get(key);
  if(same(a,b)||same(start,b)){if(a)merged.set(key,a)}
  else if(same(start,a)){if(b)merged.set(key,b)}
  else if(key.startsWith('fieldCounters:')&&a&&b&&Number.isSafeInteger(a.last)&&Number.isSafeInteger(b.last)){
   merged.set(key,{last:Math.max(Number(a.last),Number(b.last)),projectId:a.projectId});
  }else conflicts.push({key,left:a,right:b});
 }
 if(conflicts.length){
  const choices=await resolve(conflicts,labels);
  if(!choices)throw new SyncCancelled();
  for(const item of conflicts){
   const choice=choices.get(item.key);
   if(!choice)throw new SyncCancelled();
   const value=item[choice];
   if(value)merged.set(item.key,value);
  }
 }
 return merged;
}

export function resolveFieldNumbers(projectId:string,state:Snapshot,cloud:Snapshot){
 const counterKey=recordKey('fieldCounters',projectId);
 const counter=state.get(counterKey);
 const number=(row:Row)=>typeof row.fieldSheetNo==='string'&&/^\d+$/.test(row.fieldSheetNo)?Number(row.fieldSheetNo):0;
 const numbered=[...state.entries()].filter(([key,value])=>key.startsWith('accountingEntries:')&&Number.isSafeInteger(number(value))&&number(value)>0);
 // A number already seen in the folder takes precedence over a number allocated offline.
 numbered.sort(([a,left],[b,right])=>Number(cloud.get(b)?.fieldSheetNo===right.fieldSheetNo)-
  Number(cloud.get(a)?.fieldSheetNo===left.fieldSheetNo)||Number(left.created||0)-Number(right.created||0)||a.localeCompare(b));
 let last=Number.isSafeInteger(counter?.last)?Number(counter?.last):0;
 for(const [,value] of numbered)last=Math.max(last,number(value));
 const seen=new Set<number>();
 let reassigned=0;
 for(const [key,value] of numbered){
  const current=number(value);
  if(!seen.has(current)){seen.add(current);continue}
  // Keep the number of the first committed record and preserve both field measurements.
  if(!Number.isSafeInteger(last+1))throw Error('Die Feldaufmaßnummer konnte nicht fortgeschrieben werden.');
  const fieldSheetNo=String(++last);
  state.set(key,{...value,fieldSheetNo});
  const draftKey=recordKey('accountingDrafts',String(value.id));
  const draft=state.get(draftKey);
  if(draft&&isRow(draft.entry))state.set(draftKey,{...draft,entry:{...draft.entry,fieldSheetNo}});
  reassigned++;
 }
 if(last&&(counter?.last!==last))state.set(counterKey,{last,projectId});
 return reassigned;
}

export async function syncProject({store,projectId,previousHead,resolve,progress}:{
 store:SyncStore;projectId?:string;previousHead?:string;resolve:ResolveConflicts;progress:(stage:string)=>void;
}){
 progress('Projektstände lesen …');
 const history=await readProjectHistory(store);
 if(projectId&&history.projectId&&projectId!==history.projectId)throw Error('Dieser Ordner gehört zu einem anderen Projekt.');
 const id=projectId||history.projectId;
 if(!id)throw Error('In diesem Ordner ist noch kein Projekt gespeichert.');
 const parents=history.heads.map(commit=>commit.id);
 if(previousHead&&!history.commits.has(previousHead))throw Error('Der zuletzt abgeglichene Projektstand fehlt im Ordner. Prüfe den OneDrive-Abgleich.');
 let cloud:Snapshot=parents.length?history.state(parents[0]):new Map();
 const combined:string[]=parents.slice(0,1);
 for(const other of parents.slice(1)){
  cloud=await mergeSnapshots(history.commonBase(combined,other),cloud,history.state(other),resolve,['Erster Ordnerstand','Zweiter Ordnerstand']);
  combined.push(other);
 }
 progress('Lokal gespeicherte Änderungen ermitteln …');
 const local=await captureProject(id);
 if(!local.exists&&!history.projectId)throw Error('Das lokale Projekt ist nicht verfügbar.');
 const baseline=previousHead?history.state(previousHead):new Map();
 const merged=local.exists?await mergeSnapshots(baseline,local.state,cloud,resolve,['Auf diesem Gerät','Im Projektordner']):new Map(cloud);
 if(!merged.has(recordKey('projects',id)))throw Error('Der Projektstand enthält keine Projektinformationen.');
 const reassignedFieldNumbers=resolveFieldNumbers(id,merged,cloud);

 const download=async(ref:{hash:string;size:number})=>{
  const available=local.files.get(ref.hash);
  if(available?.size===ref.size)return available;
  let received:Blob;
  try{received=await store.read(mediaDirectory,ref.hash+'.bin')}
  catch{throw Error('Eine Projektdatei fehlt oder ist noch nicht verfügbar. Warte, bis OneDrive vollständig abgeglichen hat.')}
  if(received.size!==ref.size||await hashBlob(received)!==ref.hash)throw Error('Eine Projektdatei ist unvollständig oder verändert. Der Abgleich wurde angehalten.');
  return received;
 };
 const changes=difference(parents.length?history.state(parents[0]):new Map(),merged);
 const files=referencedFiles(changes.map(change=>change.value));
 let uploadedFiles=0;
 let uploadedBytes=0;
 if(changes.length||parents.length>1){
  for(const [hash,ref] of files){
   if(await store.exists(mediaDirectory,hash+'.bin',ref.size))continue;
   const content=await download(ref);
   progress('Neue Datei speichern …');
   await store.write(mediaDirectory,hash+'.bin',content);
   uploadedFiles++;
   uploadedBytes+=content.size;
  }
 }
 progress('Lokale Projektdaten übernehmen …');
 const receivedRecords=difference(local.state,merged).length;
 await storeChanges(id,local,merged,download);

 let head=parents[0];
 if(changes.length||parents.length>1){
  progress('Projektstand im Ordner speichern …');
  head=crypto.randomUUID();
  const commit:Commit={format:version,id:head,projectId:id,parents,created:Date.now(),changes};
  await store.write(historyDirectory,head+'.json',new Blob([JSON.stringify(commit)],{type:'application/json'}));
 }
 return {projectId:id,head,uploadedFiles,uploadedBytes,receivedRecords,reassignedFieldNumbers,writtenRecords:changes.length};
}
