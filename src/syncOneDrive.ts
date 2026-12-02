import type {PublicClientApplication} from '@azure/msal-browser';
import {syncDatabase,type GraphFolder,type SyncStore} from './syncFolder';

const tenant=String(import.meta.env.VITE_MS_TENANT_ID||'');
const clientId=String(import.meta.env.VITE_MS_CLIENT_ID||'');
const scope=import.meta.env.VITE_MS_GRAPH_SCOPE==='Files.ReadWrite.All'?'Files.ReadWrite.All':'Files.ReadWrite';
const graphUrl='https://graph.microsoft.com/v1.0';
const guid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

export const microsoftConfigured=()=>guid.test(tenant)&&guid.test(clientId);
let clientPromise:Promise<PublicClientApplication>|undefined;
const needsSignIn=(error:unknown)=>error instanceof Error&&error.name==='InteractionRequiredAuthError';
function authentication(){
 if(!microsoftConfigured())throw Error('OneDrive ist für diese Installation noch nicht eingerichtet.');
 if(!clientPromise)clientPromise=(async()=>{
  const {PublicClientApplication}=await import('@azure/msal-browser');
  const base=new URL(import.meta.env.BASE_URL,window.location.origin);
  const client=new PublicClientApplication({
   auth:{clientId,authority:'https://login.microsoftonline.com/'+tenant,redirectUri:new URL('microsoft-auth.html',base).href},
   cache:{cacheLocation:'sessionStorage'},
  });
  await client.initialize();
  const result=await client.handleRedirectPromise();
  if(result?.account)client.setActiveAccount(result.account);
  return client;
 })().catch(error=>{clientPromise=undefined;throw error});
 return clientPromise;
}

export function startMicrosoftSignIn(){
 if(microsoftConfigured())void authentication().catch(()=>{});
}

export async function connectMicrosoft(){
 const client=await authentication();
 const account=client.getActiveAccount()||client.getAllAccounts()[0];
 if(account){
  try{await client.acquireTokenSilent({scopes:[scope],account});return true}
  catch(error){if(!needsSignIn(error))throw error}
 }
 await client.loginRedirect({scopes:[scope],account});
 return false;
}

async function token(){
 const client=await authentication();
 const account=client.getActiveAccount()||client.getAllAccounts()[0];
 if(!account)throw Error('Bitte zuerst über „OneDrive verbinden“ mit dem Firmenkonto anmelden.');
 try{return (await client.acquireTokenSilent({scopes:[scope],account})).accessToken}
 catch(error){
  if(needsSignIn(error))throw Error('Die Microsoft-Anmeldung ist abgelaufen. Bitte über „OneDrive verbinden“ erneut anmelden.');
  throw error;
 }
}

class GraphError extends Error{
 constructor(readonly status:number){
  super(status===403?'Der Ordnerzugriff wurde verweigert. Prüfe die OneDrive-Freigabe und die Freigabe der App durch eure IT.':`OneDrive antwortet mit HTTP ${status}.`);
 }
}
async function graph(path:string,options:RequestInit={}){
 const url=new URL(path.startsWith('/')?graphUrl+path:path);
 if(url.origin!=='https://graph.microsoft.com'||!url.pathname.startsWith('/v1.0/'))throw Error('Ungültiger OneDrive-Endpunkt.');
 const headers=new Headers(options.headers);
 headers.set('Authorization','Bearer '+await token());
 for(let attempt=0;;attempt++){
  const result=await fetch(url,{...options,headers});
  if(result.ok)return result;
  if(attempt>=2||![429,503].includes(result.status))throw new GraphError(result.status);
  const retry=Number(result.headers.get('Retry-After'));
  const delay=retry>0?Math.min(30,retry):2**attempt;
  await new Promise(resolve=>window.setTimeout(resolve,delay*1000));
 }
}
const isMissing=(error:unknown)=>error instanceof GraphError&&error.status===404;
const component=encodeURIComponent;
const itemPath=(drive:string,item:string)=>'/drives/'+component(drive)+'/items/'+component(item);

type GraphItem={id:string;name:string;folder?:object;file?:object;size:number;parentReference?:{driveId:string};'@microsoft.graph.downloadUrl'?:string};
type Listing={value:GraphItem[];'@odata.nextLink'?:string};

export async function graphFolder(link:string):Promise<GraphFolder>{
 let url:URL;
 try{url=new URL(link.trim())}catch{throw Error('Bitte einen gültigen OneDrive-Freigabelink eingeben.')}
 if(url.protocol!=='https:'||!(/\.sharepoint\.com$/i.test(url.hostname)||url.hostname==='1drv.ms')){
  throw Error('Bitte den Freigabelink des dienstlichen OneDrive-Ordners eingeben.');
 }
 const encoded=Array.from(new TextEncoder().encode(url.href),character=>String.fromCharCode(character)).join('');
 const sharingToken='u!'+btoa(encoded).replace(/=+$/,'').replace(/\//g,'_').replace(/\+/g,'-');
 const folder:GraphItem=await (await graph('/shares/'+sharingToken+'/driveItem',{headers:{Prefer:'redeemSharingLink'}})).json();
 if(!folder.folder||!folder.parentReference?.driveId||!folder.id)throw Error('Der Link verweist auf keinen OneDrive-Ordner.');
 return {driveId:folder.parentReference.driveId,itemId:folder.id,name:folder.name};
}

export function graphStore(folder:GraphFolder):SyncStore{
 const root=itemPath(folder.driveId,folder.itemId);
 const subfolders=new Map<string,string>();
 const getPath=(parent:string,name:string)=>parent+':/'+component(name);
 const child=async(parent:string,name:string)=>{
  try{return await (await graph(getPath(parent,name))).json() as GraphItem}
  catch(error){if(isMissing(error))return undefined;throw error}
 };
 const directory=async(name:string,create=false)=>{
  const path='sbau-akte-sync-v1/'+name;
  if(subfolders.has(path))return subfolders.get(path);
  let parent=root;
  for(const name of path.split('/')){
   let item=await child(parent,name);
   if(!item&&create){
    try{
     item=await (await graph(parent+'/children',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({name,folder:{},'@microsoft.graph.conflictBehavior':'fail'})})).json() as GraphItem;
    }catch(error){
     if(!(error instanceof GraphError&&error.status===409))throw error;
     item=await child(parent,name);
    }
   }
   if(!item)return undefined;
   if(!item.folder)throw Error('Der OneDrive-Projektordner enthält einen Dateinamenkonflikt.');
   parent=itemPath(folder.driveId,item.id);
  }
  subfolders.set(path,parent);
  return parent;
 };
 const versionsCache=(file:string)=>folder.driveId+':'+folder.itemId+':'+file;
 return {
  async list(name){
   const parent=await directory(name);
   if(!parent)return [];
   const names:string[]=[];
   let path:string|undefined=parent+'/children?$select=id,name,file';
   while(path){
    const result:Listing=await (await graph(path)).json();
    for(const entry of result.value)if(entry.file)names.push(entry.name);
    path=result['@odata.nextLink'];
   }
   return names.sort();
  },
  async read(name,file){
   const cacheKey=versionsCache(file);
   if(name==='staende'){
    const cached=await syncDatabase.commits.get(cacheKey);
    if(cached)return cached.data;
   }
   const parent=await directory(name);
   if(!parent)throw new GraphError(404);
   const item:GraphItem=await (await graph(getPath(parent,file)+'?$select=id,@microsoft.graph.downloadUrl')).json();
   const url=item['@microsoft.graph.downloadUrl'];
   if(!url||new URL(url).protocol!=='https:')throw Error('OneDrive hat keinen gültigen Download-Link bereitgestellt.');
   const result=await fetch(url,{credentials:'omit'});
   if(!result.ok)throw new GraphError(result.status);
   const blob=await result.blob();
   // Only the small, immutable revision files are cached. Media stays in the project database.
   if(name==='staende'){
    await blob.text().then(text=>JSON.parse(text));
    await syncDatabase.commits.put({id:cacheKey,data:blob});
   }
   return blob;
  },
  async exists(name,file,size){
   const parent=await directory(name);
   if(!parent)return false;
   const item=await child(parent,file);
   return Boolean(item?.file&&(size===undefined||size===item.size));
  },
  async write(name,file,data){
   const parent=await directory(name,true);
   if(!parent)throw Error('Der OneDrive-Projektordner konnte nicht angelegt werden.');
   const path=getPath(parent,file);
   if(data.size<=8*1024*1024){
    await graph(path+':/content',{method:'PUT',body:data});
   }else{
    const session:{uploadUrl:string}=await (await graph(path+':/createUploadSession',{method:'POST',headers:{'Content-Type':'application/json'},
     body:JSON.stringify({item:{name:file,'@microsoft.graph.conflictBehavior':'replace'}})})).json();
    if(new URL(session.uploadUrl).protocol!=='https:')throw Error('Ungültige OneDrive-Upload-Sitzung.');
    const chunk=320*1024*16;
    for(let offset=0;offset<data.size;offset+=chunk){
     const end=Math.min(offset+chunk,data.size);
     const result=await fetch(session.uploadUrl,{method:'PUT',credentials:'omit',
      headers:{'Content-Range':`bytes ${offset}-${end-1}/${data.size}`},body:data.slice(offset,end)});
     if(!result.ok||!(end===data.size?[200,201]:[202]).includes(result.status))throw new GraphError(result.status);
    }
   }
   if(name==='staende')await syncDatabase.commits.put({id:versionsCache(file),data});
  }
 };
}
