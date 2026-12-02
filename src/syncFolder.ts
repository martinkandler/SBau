import Dexie,{type Table} from 'dexie';
import type {Delta} from './syncRecords';

export interface SyncStore{
 list(directory:string):Promise<string[]>;
 read(directory:string,name:string):Promise<Blob>;
 exists(directory:string,name:string,size?:number):Promise<boolean>;
 write(directory:string,name:string,data:Blob):Promise<void>;
}

type Directory=FileSystemDirectoryHandle&{
 values():AsyncIterable<FileSystemHandle>;
 queryPermission(options:{mode:'readwrite'}):Promise<PermissionState>;
 requestPermission(options:{mode:'readwrite'}):Promise<PermissionState>;
};
type WritableFile=FileSystemFileHandle&{
 createWritable():Promise<{write(data:Blob):Promise<void>;close():Promise<void>;abort():Promise<void>}>;
};
const picker=()=> (window as Window&{showDirectoryPicker?:(options:{mode:'readwrite'})=>Promise<Directory>}).showDirectoryPicker;
export const supportsSyncFolder=()=> typeof picker()==='function';

export function chooseFolder(){
 const choose=picker();
 if(!choose)throw Error('Dieser Browser unterstützt keine dauerhafte Ordnerverbindung. Verwende Edge oder Chrome am PC.');
 return choose.call(window,{mode:'readwrite'});
}

export type GraphFolder={driveId:string;itemId:string;name:string};
export type SyncTarget={kind:'folder';folder:Directory}|{kind:'onedrive';folder:GraphFolder};
export type SyncLink={projectId:string;target:SyncTarget;head?:string;lastSynced?:number};
export type PortableCommit={id:string;projectId:string;base?:string;changes:Delta};
export type SyncStatus={id:string;projectId:string;method:'packet'|'folder'|'onedrive';date?:number;activity?:'export'|'import'|'write'|'check';conflict?:boolean};
type CachedCommit={id:string;data:Blob};
class SyncDatabase extends Dexie{
 links!:Table<SyncLink,string>;
 commits!:Table<CachedCommit,string>;
 portable!:Table<PortableCommit,string>;
 packetHeads!:Table<{projectId:string;id:string},string>;
 status!:Table<SyncStatus,string>;
 constructor(){
  super('SBauAkteSync');
  this.version(1).stores({links:'projectId',commits:'id'});
  this.version(2).stores({portable:'id,projectId',packetHeads:'projectId',status:'id,projectId'});
 }
}
export const syncDatabase=new SyncDatabase();

export async function authorizeFolder(folder:Directory){
 const options={mode:'readwrite'} as const;
 if(await folder.queryPermission(options)!=='granted'&&await folder.requestPermission(options)!=='granted'){
  throw Error('Der Zugriff auf den Projektordner wurde nicht erteilt.');
 }
}

const missing=(error:unknown)=>error instanceof DOMException&&error.name==='NotFoundError';

export function localFolderStore(folder:Directory):SyncStore{
 const directory=async(name:string,create=false)=>{
  const root=await folder.getDirectoryHandle('sbau-akte-sync-v1',{create});
  return root.getDirectoryHandle(name,{create}) as Promise<Directory>;
 };
 return {
  async list(name){
   try{
    const files:string[]=[];
    for await(const entry of (await directory(name)).values())if(entry.kind==='file')files.push(entry.name);
    return files.sort();
   }catch(error){if(missing(error))return [];throw error}
  },
  async read(name,file){return (await (await directory(name)).getFileHandle(file)).getFile()},
  async exists(name,file,size){
   try{const item=await (await directory(name)).getFileHandle(file);return size===undefined||(await item.getFile()).size===size}
   catch(error){if(missing(error))return false;throw error}
  },
  async write(name,file,data){
   const handle=await (await directory(name,true)).getFileHandle(file,{create:true}) as WritableFile;
   const writer=await handle.createWritable();
   try{await writer.write(data);await writer.close()}
   catch(error){void writer.abort().catch(()=>{});throw error}
  }
 };
}
