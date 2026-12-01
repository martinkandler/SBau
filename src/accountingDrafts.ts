import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {db,uid,type AccountingDraft,type AccountingEntry} from './db';

type DraftSession={
 latest:AccountingEntry;
 revision?:string;
 baseUpdated?:number;
 pending:Promise<void>;
 durable:boolean;
};

export async function assertDraftRevision(id:string,revision?:string){
 if((await db.accountingDrafts.get(id))?.revision!==revision){
  throw Error('Der Entwurf wurde in einem anderen Fenster geändert. Öffne ihn erneut im Dashboard.');
 }
}

export function useAccountingDraft(entry:AccountingEntry|null){
 const session=useRef<DraftSession|null>(null);
 const [status,setStatus]=useState<'empty'|'saving'|'saved'|'error'>('empty');
 const begin=(entry:AccountingEntry,baseUpdated?:number,draft?:AccountingDraft)=>{
  session.current={latest:entry,baseUpdated,revision:draft?.revision,pending:Promise.resolve(),durable:true};
  setStatus(draft?'saved':'empty');
 };

 useLayoutEffect(()=>{
  const active=session.current;
  if(!entry||!active||active.latest.id!==entry.id||active.latest===entry)return;
  active.latest=entry;
  active.durable=false;
  setStatus('saving');
  const revision=uid();
  const write=active.pending.catch(()=>{}).then(async()=>{
   if(active.latest!==entry)return;
   await db.transaction('rw',db.accountingDrafts,async()=>{
    await assertDraftRevision(entry.id,active.revision);
    await db.accountingDrafts.put({
     id:entry.id,projectId:entry.projectId,entry,revision,baseUpdated:active.baseUpdated,updated:Date.now(),
    });
   });
   active.revision=revision;
  });
  active.pending=write;
  void write.then(()=>{
   if(active.pending!==write)return;
   active.durable=true;
   if(session.current===active)setStatus('saved');
  },()=>{
   if(active.pending===write&&session.current===active)setStatus('error');
  });
 },[entry]);

 useEffect(()=>{
  if(!entry)return;
  const protect=(event:BeforeUnloadEvent)=>{
   if(session.current?.durable!==false)return;
   event.preventDefault();
   event.returnValue='';
  };
  window.addEventListener('beforeunload',protect);
  return()=>window.removeEventListener('beforeunload',protect);
 },[entry?.id]);

 const flush=async()=>{
  const active=session.current;
  if(!active)throw Error('Leistungseditor ist nicht geöffnet.');
  await active.pending;
  return {revision:active.revision,baseUpdated:active.baseUpdated};
 };
 const discard=async()=>{
  const active=session.current;
  if(!active)return;
  await active.pending.catch(()=>{});
  if(!active.revision)return;
  await db.transaction('rw',db.accountingDrafts,async()=>{
   await assertDraftRevision(active.latest.id,active.revision);
   await db.accountingDrafts.delete(active.latest.id);
  });
 };
 return {begin,flush,discard,status};
}
