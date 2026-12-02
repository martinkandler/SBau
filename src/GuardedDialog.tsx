import {useEffect,useRef,type ReactNode} from 'react';
import {confirmDialog,discardMessage,discardOptions} from './dialogs';

// Dialog drafts use immutable updates. Binary attachments keep their identity.
export function sameDraft(a:unknown,b:unknown):boolean{
 if(Object.is(a,b))return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||a instanceof Blob||b instanceof Blob)return false;
 const left=Object.entries(a),right=Object.keys(b);
 return left.length===right.length&&left.every(([key,value])=>Object.hasOwn(b,key)&&sameDraft(value,(b as Record<string,unknown>)[key]));
}

export function useConfirmDiscard(onDiscard:()=>void|Promise<void>,disabled=false,dirty=false,message=discardMessage){
 const pending=useRef(false);
 return async ()=>{
  if(disabled||pending.current)return;
  pending.current=true;
  try{
   if(!dirty||await confirmDialog(message,discardOptions))await onDiscard();
  }finally{pending.current=false}
 };
}

export default function GuardedDialog({children,onDiscard,className='modalback',disabled,message,value,dirty=false,backdrop=true}:{
 children:(requestClose:()=>void)=>ReactNode;
 onDiscard:()=>void|Promise<void>;
 className?:string;
 disabled?:boolean;
 message?:string;
 value?:unknown;
 dirty?:boolean;
 backdrop?:boolean;
}){
 const frame=useRef<HTMLDivElement>(null);
 const initial=useRef(value);
 const dismiss=useConfirmDiscard(onDiscard,disabled,dirty||!sameDraft(initial.current,value),message);
 const close=useRef(dismiss);
 close.current=dismiss;

 useEffect(()=>{
  const onKey=(event:KeyboardEvent)=>{
   if(event.key!=='Escape'||event.defaultPrevented||document.querySelector('[role=alertdialog]'))return;
   // An open export dropdown handles Escape before its containing editor.
   if(event.target instanceof Element&&event.target.closest('.editor-export')?.querySelector('[aria-expanded=true]'))return;
   const layers=document.querySelectorAll<HTMLElement>('.modalback,.photo-editor,.field-sketch-expanded');
   let top:HTMLElement|undefined;
   let highest=-Infinity;
   for(const layer of layers){
    const z=Number(window.getComputedStyle(layer).zIndex)||0;
    if(z>=highest){highest=z;top=layer}
   }
   if(top!==frame.current)return;
   event.preventDefault();
   event.stopPropagation();
   void close.current();
  };
  document.addEventListener('keydown',onKey,true);
  return()=>document.removeEventListener('keydown',onKey,true);
 },[]);

 const requestClose=()=>{void dismiss()};
 return <div ref={frame} className={className} onClick={event=>{
  if(backdrop&&event.target===event.currentTarget)requestClose();
 }}>{children(requestClose)}</div>;
}
