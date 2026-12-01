import {useEffect,useRef,type ReactNode} from 'react';
import {confirmDialog,discardMessage,discardOptions} from './dialogs';

export function useConfirmDiscard(onDiscard:()=>void|Promise<void>,disabled=false,message=discardMessage){
 const pending=useRef(false);
 return async ()=>{
  if(disabled||pending.current)return;
  pending.current=true;
  try{
   if(await confirmDialog(message,discardOptions))await onDiscard();
  }finally{pending.current=false}
 };
}

export default function GuardedDialog({children,onDiscard,className='modalback',disabled,message,backdrop=true}:{
 children:(requestClose:()=>void)=>ReactNode;
 onDiscard:()=>void|Promise<void>;
 className?:string;
 disabled?:boolean;
 message?:string;
 backdrop?:boolean;
}){
 const frame=useRef<HTMLDivElement>(null);
 const dismiss=useConfirmDiscard(onDiscard,disabled,message);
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
