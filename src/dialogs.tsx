import {createPortal} from 'react-dom';
import {useEffect,useRef,useState} from 'react';
import {AlertTriangle,Info,X} from 'lucide-react';

/*
 * Einheitliche Dialoge für sbau.akte.
 *
 *   if(!(await confirmDialog('Foto endgültig löschen?')))return;
 *   notify('Projekt importiert.','success');
 *
 * <DialogHost/> muss einmal in der App eingebunden sein. Ohne Host fällt das Modul
 * auf window.confirm / window.alert zurück, damit nie eine Rückfrage verloren geht.
 */

export type ConfirmOptions={confirmLabel?:string;cancelLabel?:string;danger?:boolean};
export const discardMessage='Eingabe wirklich verwerfen? Ungespeicherte Eingaben und Änderungen gehen verloren.';
export const discardOptions:ConfirmOptions={confirmLabel:'Verwerfen',cancelLabel:'Weiter bearbeiten',danger:true};
export type ToastKind='success'|'error'|'info';

type ConfirmRequest={id:number;message:string;options:ConfirmOptions;resolve:(value:boolean)=>void;acknowledge?:boolean;input?:{label:string;initial:string;resolve:(value:string|null)=>void}};
type ToastItem={id:number;message:string;kind:ToastKind};

let nextId=1;
let confirmListener:((request:ConfirmRequest)=>void)|null=null;
let toastListener:((toast:ToastItem)=>void)|null=null;

/** Fragt vor einer Aktion nach. Löst mit true (bestätigt) oder false (abgebrochen/Escape) auf. */
export function confirmDialog(message:string,options:ConfirmOptions={}):Promise<boolean>{
  const listener=confirmListener;
  if(!listener)return Promise.resolve(window.confirm(message));
  return new Promise<boolean>(resolve=>listener({id:nextId++,message,options,resolve}));
}

/** Zeigt eine Meldung, bis sie bestätigt wird. */
export function notify(message:string,kind:ToastKind='info'){
  const listener=toastListener;
  if(!listener){window.alert(message);return}
  listener({id:nextId++,message,kind});
}

export function requestText(message:string,label:string,initial=''):Promise<string|null>{
 const listener=confirmListener;
 if(!listener)return Promise.resolve(null);
 return new Promise(resolve=>listener({
  id:nextId++,message,options:{confirmLabel:'Übernehmen',danger:false},resolve:()=>{},
  input:{label,initial,resolve},
 }));
}

const destructive=/löschen|entfern|überschreib/i;
function defaultLabel(message:string){
  if(/löschen/i.test(message))return 'Löschen';
  if(/entfern/i.test(message))return 'Entfernen';
  if(/überschreib/i.test(message))return 'Überschreiben';
  return 'Bestätigen';
}

function ConfirmView({request,onClose}:{request:ConfirmRequest;onClose:(value:boolean)=>void}){
  const [confirmDiscard,setConfirmDiscard]=useState(false);
  const {id}=request;
  const message=confirmDiscard?discardMessage:request.message;
  const options=confirmDiscard?discardOptions:request.options;
  const showingInput=!!request.input&&!confirmDiscard;
  const dismiss=()=>{
    if(showingInput&&input!==(request.input?.initial||'')&&!document.querySelector('.modalback')){setConfirmDiscard(true);return}
    if(confirmDiscard){setConfirmDiscard(false);return}
    onClose(false);
  };
  const danger=options.danger??destructive.test(message);
  const confirmLabel=options.confirmLabel??defaultLabel(message);
  // „Frage? Zusatzhinweis.“ -> Frage als Überschrift, Hinweis als Absatz
  const split=message.indexOf('? ');
  const heading=split>=0?message.slice(0,split+1):message;
  const detail=split>=0?message.slice(split+2):'';
  const [input,setInput]=useState(request.input?.initial||'');
  const inputRef=useRef<HTMLInputElement>(null);
  const closeButton=useRef<HTMLButtonElement>(null);
  const cancelRef=useRef<HTMLButtonElement>(null);
  const okRef=useRef<HTMLButtonElement>(null);
  const closeRef=useRef(dismiss);
  closeRef.current=dismiss;

  useEffect(()=>{
    const previous=document.activeElement as HTMLElement|null;
    return()=>previous?.focus();
  },[]);
  useEffect(()=>{
    // Bei Löschvorgängen liegt der Fokus auf „Abbrechen“, damit Enter nichts Unwiderrufliches auslöst.
    (showingInput?inputRef:danger&&!request.acknowledge?cancelRef:okRef).current?.focus();
    const onKey=(e:KeyboardEvent)=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeRef.current();return}
      if(e.key!=='Tab')return;
      const controls=[closeButton.current,inputRef.current,cancelRef.current,okRef.current].filter(
        (control):control is HTMLButtonElement|HTMLInputElement=>!!control&&!control.disabled,
      );
      const first=controls[0],last=controls.at(-1);
      const current=document.activeElement as HTMLButtonElement|HTMLInputElement;
      if(e.shiftKey&&current===first){e.preventDefault();last?.focus()}
      else if(!e.shiftKey&&current===last){e.preventDefault();first?.focus()}
      else if(!controls.includes(current)){e.preventDefault();first?.focus()}
    };
    document.addEventListener('keydown',onKey,true);
    return()=>document.removeEventListener('keydown',onKey,true);
  },[danger,showingInput]);

  return <div className="dlg-back" onClick={e=>{if(e.target===e.currentTarget)dismiss()}}>
    <form onSubmit={e=>{e.preventDefault();if(confirmDiscard){onClose(false);return}if(request.input){if(input.trim()){request.input.resolve(input.trim());onClose(true)}}else onClose(true)}} className={'dlg'+(danger?' dlg--danger':'')} role="alertdialog" aria-modal="true" aria-labelledby={'dlg-title-'+id} aria-describedby={detail?'dlg-detail-'+id:undefined}>
      <button type="button" ref={closeButton} className="modal-close-x dlg-close" aria-label="Schließen" onClick={dismiss}><X size={20}/></button><div className="dlg-head">
        <span className="dlg-icon" aria-hidden="true">{danger?<AlertTriangle size={22}/>:<Info size={22}/>}</span>
        <div className="dlg-text">
          <h2 id={'dlg-title-'+id}>{heading}</h2>
          {detail&&<p id={'dlg-detail-'+id} className="dlg-detail">{detail}</p>}
        </div>
      </div>
      {showingInput&&request.input&&<label className="dlg-input">{request.input.label}<input ref={inputRef} required value={input} onChange={event=>setInput(event.target.value)}/></label>}
      <div className="dlg-actions">
        {!request.acknowledge&&<button type="button" ref={cancelRef} onClick={dismiss}>{options.cancelLabel??'Abbrechen'}</button>}
        <button type="submit" ref={okRef} className={'dlg-confirm'+(danger?' is-danger':'')} disabled={showingInput&&!input.trim()}>{confirmLabel}</button>
      </div>
    </form>
  </div>;
}

export function DialogHost(){
  const [queue,setQueue]=useState<ConfirmRequest[]>([]);
  useEffect(()=>{
    confirmListener=request=>setQueue(items=>[...items,request]);
    toastListener=toast=>setQueue(items=>[...items,{
      id:toast.id,message:toast.message,options:{confirmLabel:'OK',danger:false},acknowledge:true,resolve:()=>{},
    }]);
    return()=>{confirmListener=null;toastListener=null};
  },[]);
  const active=queue[0];
  return active?createPortal(<ConfirmView key={active.id} request={active} onClose={value=>{
    if(!value)active.input?.resolve(null);
    active.resolve(value);
    setQueue(items=>items.slice(1));
  }}/>,document.body):null;
}

export function showError(message:string){
 notify(message,'error');
}
