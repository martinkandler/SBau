import React from 'react';
import {type LucideIcon,Hand,MousePointer2,Pencil,Minus,Square,Circle,ArrowUpRight,Type,Undo2,Redo2,Download} from 'lucide-react';
export type EditorTool='navigate'|'select'|'pen'|'line'|'rectangle'|'circle'|'arrow'|'text';
const labels:Record<EditorTool,string>={navigate:'Verschieben',select:'Auswählen',pen:'Freihand',line:'Linie',rectangle:'Rechteck',circle:'Kreis',arrow:'Pfeil',text:'Text'};
const icons:Record<EditorTool,LucideIcon>={navigate:Hand,select:MousePointer2,pen:Pencil,line:Minus,rectangle:Square,circle:Circle,arrow:ArrowUpRight,text:Type};
export function EditorTools<T extends EditorTool>({tools,value,onChange}:{tools:readonly T[];value:T;onChange:(tool:T)=>void}){return <div className="editor-tools" role="toolbar" aria-label="Zeichenwerkzeuge">{tools.map(t=>{const Icon:LucideIcon=icons[t];return <button type="button" key={t} className={value===t?'selected':''} aria-pressed={value===t} title={labels[t]} aria-label={labels[t]} onClick={()=>onChange(t)}><Icon size={17}/></button>})}</div>}
export {Undo2,Redo2,Download};

export function ExportMenu({items,disabled=false}:{items:{label:string;action:()=>void}[];disabled?:boolean}){
 const [open,setOpen]=React.useState(false);
 const root=React.useRef<HTMLDivElement>(null);
 React.useEffect(()=>{
  if(!open)return;
  const close=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node))setOpen(false)};
  document.addEventListener('pointerdown',close);
  return()=>document.removeEventListener('pointerdown',close);
 },[open]);
 return <div className="editor-export" ref={root} onKeyDown={event=>{
  if(event.key==='Escape'&&open){event.stopPropagation();setOpen(false);root.current?.querySelector('button')?.focus()}
 }}>
  <button type="button" aria-expanded={open} disabled={disabled} onClick={()=>setOpen(value=>!value)}><Download size={16}/> Export</button>
  {open&&<div className="editor-export-options" role="group" aria-label="Exportformate">{items.map(({label,action})=><button type="button" key={label} onClick={()=>{setOpen(false);action()}}>{label}</button>)}</div>}
 </div>
}
