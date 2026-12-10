import {useEffect,useSyncExternalStore} from 'react';
import {LoaderCircle} from 'lucide-react';

let count=0;
const listeners=new Set<()=>void>();
const subscribe=(listener:()=>void)=>{listeners.add(listener);return()=>{listeners.delete(listener)}};
const update=(change:number)=>{count+=change;listeners.forEach(listener=>listener())};
const snapshot=()=>count>0;

export function useLoadingIndicator(active:boolean){
 useEffect(()=>{
  if(!active)return;
  update(1);return()=>update(-1);
 },[active]);
}

export async function withLoading<T>(task:()=>Promise<T>){
 update(1);
 try{return await task()}
 finally{update(-1)}
}

export default function LoadingIndicator(){
 const active=useSyncExternalStore(subscribe,snapshot);
 return active?<div className="loading-indicator" role="status"><LoaderCircle size={17} aria-hidden="true"/> Lädt. Bitte warten.</div>:null;
}
