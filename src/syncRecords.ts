import Dexie,{type Table} from 'dexie';
import {db,projectDataTables,type Project} from './db';
import {readStoredProject} from './projectBackup';

export type Row=Record<string,unknown>;
export type Snapshot=Map<string,Row>;
export type Delta={key:string;value:Row|null}[];
const tableNames=['projects',...projectDataTables] as const;
type TableName=typeof tableNames[number];
const table=(name:TableName)=>db[name] as unknown as Table<Row,string>;

export const isRow=(value:unknown):value is Row=>!!value&&typeof value==='object'&&!Array.isArray(value);
const toHex=(bytes:ArrayBuffer)=>Array.from(new Uint8Array(bytes),byte=>byte.toString(16).padStart(2,'0')).join('');
export const hashBytes=async(bytes:ArrayBuffer)=>toHex(await crypto.subtle.digest('SHA-256',bytes));
export const hashBlob=async(blob:Blob)=>hashBytes(await blob.arrayBuffer());
export const imageHash=/^[a-f0-9]{64}$/;
export const recordKey=(tableName:TableName,id:string)=>tableName+':'+id;

function splitKey(key:string){
 const separator=key.indexOf(':');
 return {name:key.slice(0,separator) as TableName,id:key.slice(separator+1)};
}

export function validRecord(key:string,value:unknown,projectId:string):boolean{
 const {name,id}=splitKey(key);
 if(!tableNames.includes(name)||!id||name==='projects'&&id!==projectId)return false;
 if(value===null)return name!=='projects';
 if(!isRow(value))return false;
 if(name==='projects')return value.id===projectId&&typeof value.name==='string';
 if(value.projectId!==projectId||id!==(name==='fieldCounters'?projectId:value.id))return false;
 if(name==='appCategories'&&value.scope!=='project')return false;
 if(name==='accountingDrafts'&&(!isRow(value.entry)||value.entry.id!==id||value.entry.projectId!==projectId||typeof value.revision!=='string'))return false;
 return true;
}

type Media={hash:string;type:string;size:number;dataUrl?:boolean};
const mediaMarker='$sbauFile';
function mediaReference(value:unknown):Media|undefined{
 if(!isRow(value)||!(mediaMarker in value))return;
 const media=value[mediaMarker];
 if(!isRow(media)||typeof media.hash!=='string'||!imageHash.test(media.hash)||typeof media.type!=='string'||
  typeof media.size!=='number'||!Number.isSafeInteger(media.size)||media.size<0)throw Error('Ungültiger Dateiverweis im Projektordner.');
 return media as Media;
}

async function encode(value:unknown,files:Map<string,Blob>,key=''):Promise<unknown>{
 const embedded=key==='image'&&typeof value==='string'&&/^data:image\/[^;,]+;base64,/.test(value);
 if(value instanceof Blob||embedded){
  const blob=value instanceof Blob?value:await (await fetch(String(value))).blob();
  const hash=await hashBlob(blob);
  files.set(hash,blob);
  const reference:Media={hash,type:blob.type,size:blob.size};
  if(embedded)reference.dataUrl=true;
  return {[mediaMarker]:reference};
 }
 if(Array.isArray(value)){
  const items=[];
  for(const item of value)items.push(await encode(item,files,key));
  return items;
 }
 if(isRow(value)){
  const fields:[string,unknown][]=[];
  for(const field of Object.keys(value).sort())if(value[field]!==undefined)fields.push([field,await encode(value[field],files,field)]);
  return Object.fromEntries(fields);
 }
 return value;
}

function readDataUrl(blob:Blob):Promise<string>{
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(String(reader.result));
  reader.onerror=()=>reject(reader.error);
  reader.readAsDataURL(blob);
 });
}

export function referencedFiles(value:unknown,files=new Map<string,Media>()):Map<string,Media>{
 const media=mediaReference(value);
 if(media)files.set(media.hash,media);
 else if(Array.isArray(value))value.forEach(item=>referencedFiles(item,files));
 else if(isRow(value))Object.values(value).forEach(item=>referencedFiles(item,files));
 return files;
}

async function hydrate(value:unknown,readFile:(ref:Media)=>Promise<Blob>):Promise<unknown>{
 const media=mediaReference(value);
 if(media){
  const blob=await readFile(media);
  if(blob.size!==media.size)throw Error('Die Größe einer Originaldatei stimmt nicht mit ihrem Dateiverweis überein.');
  const typed=blob.type===media.type?blob:new Blob([blob],{type:media.type});
  return media.dataUrl?readDataUrl(typed):typed;
 }
 if(Array.isArray(value)){
  const items=[];
  for(const item of value)items.push(await hydrate(item,readFile));
  return items;
 }
 if(isRow(value)){
  const fields:[string,unknown][]=[];
  for(const [key,item] of Object.entries(value))fields.push([key,await hydrate(item,readFile)]);
  return Object.fromEntries(fields);
 }
 return value;
}

function projectRow(project:Project){
 const {deleted,categoryStandards,documentKindsInitialized,...fields}=project;
 return {...fields,coverRemoved:'coverImage' in project&&!(project.coverImage instanceof Blob)?true:undefined};
}

export async function captureProject(projectId:string){
 const stored=await readStoredProject(projectId);
 const state:Snapshot=new Map();
 const raw:Snapshot=new Map();
 const files=new Map<string,Blob>();
 if(stored?.project.deleted)throw Error('Das Projekt befindet sich im Papierkorb.');
 if(stored){
  const data={...projectRow(stored.project),categoryStandards:stored.categoryStandards,documentKindsInitialized:stored.documentKindsInitialized};
  state.set(recordKey('projects',projectId),await encode(data,files) as Row);
  raw.set(recordKey('projects',projectId),stored.project as unknown as Row);
  for(const [index,name] of projectDataTables.entries()){
   for(const row of stored.rows[index]){
    const id=name==='fieldCounters'?projectId:row.id!;
    const key=recordKey(name,id);
    state.set(key,await encode(row,files) as Row);
    raw.set(key,row);
   }
  }
 }
 return {state,raw,files,exists:!!stored};
}

export const same=(left:Row|undefined,right:Row|undefined)=>JSON.stringify(left)===JSON.stringify(right);
export function difference(base:Snapshot,next:Snapshot):Delta{
 const keys=new Set([...base.keys(),...next.keys()]);
 return [...keys].sort().filter(key=>!same(base.get(key),next.get(key))).map(key=>({key,value:next.get(key)??null}));
}

export async function storeChanges(projectId:string,previous:Awaited<ReturnType<typeof captureProject>>,next:Snapshot,readFile:(ref:Media)=>Promise<Blob>,verifyStoredPdfs=false){
 const changes=difference(previous.state,next);
 if(!changes.length)return;
 const prepared:{key:string;name:TableName;id:string;decoded:Row|null;verify?:{field:string;media:Media}}[]=[];
 for(const {key,value} of changes){
  if(!validRecord(key,value,projectId))throw Error('Ein Datensatz gehört nicht zum gewählten Projekt.');
  const {name,id}=splitKey(key);
  const decoded=value?await hydrate(value,readFile) as Row:null;
  if(decoded&&name==='projects'){
   if(decoded.coverRemoved===true)decoded.coverImage=undefined;
   delete decoded.coverRemoved;
   decoded.deleted=false;
  }
  const field=name==='documents'?'original':name==='plans'||name==='planRevisions'?'blob':undefined;
  const media=verifyStoredPdfs&&field?mediaReference(value?.[field]):undefined;
  prepared.push({key,name,id,decoded,verify:field&&media&&value?.mime==='application/pdf'?{field,media}:undefined});
 }
 const tables=[...new Set(prepared.map(change=>change.name))].map(table);
 await db.transaction('rw',tables,async()=>{
  for(const {name,id,key,decoded,verify} of prepared){
   const bucket=table(name);
   const current=await bucket.get(id);
   const expected=previous.raw.get(key);
   if(current&&name!=='projects'&&current.projectId!==projectId)throw Error('Eine Datensatz-ID gehört bereits zu einem anderen Projekt.');
   const sameLocal=current===undefined&&expected===undefined||
    (current!==undefined&&expected!==undefined&&await Dexie.waitFor((async()=>{
     const before=await encode(expected,new Map()) as Row;
     const currentValue=await encode(current,new Map()) as Row;
     return same(currentValue,before);
    })()));
   if(!sameLocal)throw Error('Lokale Daten wurden während des Abgleichs geändert. Bitte erneut abgleichen.');
   if(decoded){
    await bucket.put(decoded);
    if(verify){
     const stored=(await bucket.get(id))?.[verify.field];
     if(!(stored instanceof Blob)||stored.size!==verify.media.size||await Dexie.waitFor(hashBlob(stored))!==verify.media.hash)
      throw Error('Eine PDF-Datei konnte nicht korrekt gespeichert werden. Das Paket wurde nicht übernommen.');
    }
   }else await bucket.delete(id);
  }
 });
}
