import type {Table} from 'dexie';
import {isCoverView} from './projectCover';
import {legacyDocumentKindsInitialized} from './DocumentKindSettings';
import {db,projectDataTables as tables,type AppCategory,type Project} from './db';

const FORMAT='sbau.akte-0.40.5';
const legacyFormats=new Set(['0.10','0.12','0.13','0.14','0.15','0.17','0.19','0.21','0.23','0.25','0.36'].map(version=>'sbau.akte-'+version));
type TableName=typeof tables[number];
const newerTables=new Set<TableName>(['lvImports','accountingSheets','accountingEntries','fieldCounters','accountingDrafts','invoices']);
const legacyTables=tables.filter(name=>!newerTables.has(name));
type BackupRow={projectId:string;id?:string;[field:string]:unknown};
const projectTable=(name:TableName)=>db[name] as Table<BackupRow,string>;
const mediaFields:Partial<Record<TableName,readonly string[]>>={
 invoices:['xml'],plans:['blob'],planRevisions:['blob'],documents:['original'],photos:['original','annotation'],
};

function readBase64(blob:Blob):Promise<string>{
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(String(reader.result).split(',')[1]);
  reader.onerror=()=>reject(reader.error);
  reader.readAsDataURL(blob);
 });
}

function legacyPhotoType(value:string){
 if(value.startsWith('/9j/'))return 'image/jpeg';
 if(value.startsWith('iVBORw0KGgo'))return 'image/png';
 if(value.startsWith('R0lGOD'))return 'image/gif';
 if(value.startsWith('UklGR'))return 'image/webp';
 if(value.startsWith('PHN2Zy'))return 'image/svg+xml';
 return 'application/octet-stream';
}

async function encodeRows(name:TableName,rows:BackupRow[]){
 const fields=mediaFields[name];
 if(!fields)return rows;
 return Promise.all(rows.map(async row=>{
  const encoded={...row};
  for(const field of fields){
   const blob=row[field];
   if(blob instanceof Blob)encoded[field]={type:blob.type,base64:await readBase64(blob)};
  }
  return encoded;
 }));
}
function isRecord(value:unknown):value is Record<string,unknown>{
 return !!value&&typeof value==='object'&&!Array.isArray(value);
}
function decodeBlob(base64:string,mime:string){
 const bytes=Uint8Array.from(atob(base64),character=>character.charCodeAt(0));
 return new Blob([bytes],{type:mime});
}
function decodeMedia(name:TableName,row:BackupRow,legacy:boolean){
 const decoded={...row};
 for(const field of mediaFields[name]||[]){
  const encoded=row[field];
  if(encoded==null&&field==='annotation'){delete decoded[field];continue}
  const base64=isRecord(encoded)?encoded.base64:legacy?encoded:undefined;
  if(typeof base64!=='string')throw Error('Dateiinhalt fehlt in '+name+'.');
  const mime=isRecord(encoded)&&typeof encoded.type==='string'?encoded.type:
   field==='annotation'?'image/png':name==='photos'?legacyPhotoType(base64):typeof row.mime==='string'?row.mime:'application/octet-stream';
  decoded[field]=decodeBlob(base64,mime);
 }
 return decoded;
}

export async function readStoredProject(projectId:string){
 const [project,rows,globalCategories]=await db.transaction('r',[db.projects,...tables.map(projectTable)],async()=>{
  const project=await db.projects.get(projectId);
  return [project,await Promise.all(tables.map(name=>projectTable(name).where('projectId').equals(projectId).toArray())),await db.appCategories.where('scope').equals('global').toArray()] as const;
 });
 if(!project)return;
 const standards=new Map(globalCategories.map(category=>[category.id,category]));
 for(const category of project.categoryStandards||[])standards.set(category.id,category);
 return {
  project,rows,categoryStandards:[...standards.values()],
  documentKindsInitialized:project.documentKindsInitialized||legacyDocumentKindsInitialized(projectId)||undefined
 };
}

export async function exportProjectBackup(projectId:string){
 const stored=await readStoredProject(projectId);
 if(!stored)throw Error('Projekt ist nicht verfügbar.');
 const {project,rows,categoryStandards,documentKindsInitialized}=stored;
 const encoded=await Promise.all(tables.map(async(name,index)=>[name,await encodeRows(name,rows[index])] as const));
 const cover=project.coverImage instanceof Blob?{type:project.coverImage.type,base64:await readBase64(project.coverImage)}:undefined;
 const savedProject={...project,coverImage:cover,coverRemoved:!cover&&'coverImage' in project?true:undefined,categoryStandards,documentKindsInitialized};
 return {project,file:new Blob([JSON.stringify({format:FORMAT,project:savedProject,...Object.fromEntries(encoded)})],{type:'application/json'})};
}

export async function readProjectBackup(file:File){
 const data:unknown=JSON.parse(await file.text());
 if(!isRecord(data)||typeof data.format!=='string'||!isRecord(data.project)||typeof data.project.id!=='string'||!data.project.id||
   typeof data.project.name!=='string'||!Array.isArray(data.plans))throw Error('Ungültiges Sicherungsformat.');
 const legacy=legacyFormats.has(data.format);
 if(!legacy&&data.format!==FORMAT)throw Error('Sicherungsversion wird nicht unterstützt.');
 const {coverImage,coverRemoved,coverView,categoryStandards,documentKindsInitialized,...projectData}=data.project;
 const project=projectData as Project;
 if(documentKindsInitialized===true)project.documentKindsInitialized=true;
 if(categoryStandards!==undefined){
  if(!Array.isArray(categoryStandards)||categoryStandards.some(category=>!isRecord(category)||category.scope!=='global'||
    typeof category.id!=='string'||typeof category.name!=='string'||!['component','plan','quality'].includes(String(category.system))||
    typeof category.active!=='boolean'||typeof category.sortOrder!=='number'||category.projectId!==undefined)){
   throw Error('Ungültige Standardkategorien in der Projektsicherung.');
  }
  project.categoryStandards=categoryStandards as AppCategory[];
 }
 if(coverRemoved===true&&coverImage===undefined)project.coverImage=undefined;
 else if(coverImage!==undefined){
  if(!isRecord(coverImage)||typeof coverImage.type!=='string'||!/^image\/(jpeg|png|webp)$/.test(coverImage.type)||typeof coverImage.base64!=='string'){
   throw Error('Ungültiges Projekt-Titelbild in der Sicherung.');
  }
  project.coverImage=decodeBlob(coverImage.base64,coverImage.type);
  if(isCoverView(coverView))project.coverView=coverView;
 }
 const selected:readonly TableName[]=legacy?legacyTables:tables;
 const collections=selected.map(name=>{
  const raw=data[name]??(legacy||name==='invoices'?[]:null);
  if(!Array.isArray(raw))throw Error('Die Sicherung enthält keine gültige Tabelle für '+name+'.');
  const keys=new Set<string>();
  const rows:BackupRow[]=[];
  for(const row of raw){
   if(!isRecord(row)||row.projectId!==project.id)throw Error('Fremde Projektzuordnung in '+name+'.');
   // Alte Sicherungen konnten globale Standardkategorien als Projektkategorien enthalten.
   if(legacy&&name==='categories'&&typeof row.id==='string'&&/^component:\d+$/.test(row.id))continue;
   if(legacy&&name==='appCategories'&&row.scope!=='project')continue;
   if(name==='appCategories'&&row.scope!=='project')throw Error('Ungültige Kategoriezuordnung.');
   const key=name==='fieldCounters'?row.projectId:row.id;
   if(typeof key!=='string'||!key||keys.has(key))throw Error('Ungültige oder doppelte Datensatz-ID in '+name+'.');
   keys.add(key);
   if(name==='accountingDrafts'&&(!isRecord(row.entry)||row.entry.projectId!==project.id||row.entry.id!==row.id||typeof row.revision!=='string')){
    throw Error('Ungültiger Leistungsentwurf.');
   }
   rows.push(decodeMedia(name,row as BackupRow,legacy));
  }
  return {name,rows,keys:[...keys]};
 });
 return {project,collections};
}

export async function restoreProjectBackup(backup:Awaited<ReturnType<typeof readProjectBackup>>,replace:boolean){
 const {project,collections}=backup;
 await db.transaction('rw',[db.projects,...collections.map(group=>projectTable(group.name))],async()=>{
  const existing=await db.projects.get(project.id);
  if(existing&&!replace)throw Error('Projekt-ID existiert bereits.');
  for(const {name,rows,keys} of collections){
   const table=projectTable(name);
   if((await table.bulkGet(keys)).some(row=>row&&row.projectId!==project.id))throw Error('Datensatz-ID gehört zu einem anderen Projekt.');
   await table.where('projectId').equals(project.id).delete();
   await table.bulkPut(rows);
  }
  await db.projects.put({...project,deleted:false});
 });
}
