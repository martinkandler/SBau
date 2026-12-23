import GuardedDialog from './GuardedDialog';
import {lvKind} from './lvKind';
import {useState} from 'react';
import {ChevronDown,ChevronRight,X} from 'lucide-react';
import type {LVPosition} from './db';
type Node={key:string;label:string;children:Node[];position?:LVPosition};
export function buildLVTree(positions:LVPosition[]):Node[]{
 const roots:Node[]=[];
 for(const kind of ['Vertrag','Nachtrag']){
  const root:Node={key:kind,label:kind==='Vertrag'?'Hauptleistungsverzeichnis':'Nachtragsleistungsverzeichnis',children:[]};roots.push(root);
  const rows=positions.filter(p=>lvKind(p.kind)===kind);
  const groups=new Map<string,Node>();
  const ensure=(path:string):Node=>{const existing=groups.get(path);if(existing)return existing;const parent=path.includes('.')?ensure(path.slice(0,path.lastIndexOf('.'))):root;const n:Node={key:kind+':'+path,label:path,children:[]};groups.set(path,n);parent.children.push(n);return n};
  for(const p of rows){const path=p.oz.replace(/\.+$/,'');if(p.rowType==='Titel'||p.rowType==='Untertitel'){ensure(path).label=p.oz+' '+p.text;continue}const parent=path.includes('.')?ensure(path.slice(0,path.lastIndexOf('.'))):root;parent.children.push({key:p.id,label:p.oz+' – '+p.text,children:[],position:p})}
 }
 return roots;
}
export default function LVPicker({positions,selected,onClose,onSelect,preferred=[]}:{preferred?:string[];positions:LVPosition[];selected:string;onClose:()=>void;onSelect:(id:string)=>void}){
 const [query,setQuery]=useState(''),[open,setOpen]=useState<string[]>(['Vertrag','Nachtrag']);
 const [preview,setPreview]=useState('');
 const [all,setAll]=useState(false);
 const suggested=positions.filter(p=>!p.archived&&preferred.includes(p.id));
 const roots=buildLVTree(positions.filter(p=>!p.archived||p.id===selected));
 const q=query.trim().toLocaleLowerCase('de');
 const matches=(n:Node):boolean=>!!n.position&&(n.label+' '+(n.position.longText||'')).toLocaleLowerCase('de').includes(q)||n.children.some(matches);
 const render=(n:Node,depth:number):React.ReactNode=>{
  if(q&&!matches(n))return null;
  const item=n.position;
  const expanded=item?preview===item.id:!!q||open.includes(n.key);
  return <div key={n.key}>
   <button type="button" className={'lv-tree-row '+(item?.id===selected?'primary':'')} style={{paddingLeft:12+depth*18}}
    onClick={()=>item?setPreview(expanded?'':item.id):setOpen(old=>old.includes(n.key)?old.filter(key=>key!==n.key):[...old,n.key])}
    aria-expanded={expanded}>
    {expanded?<ChevronDown size={16}/>:<ChevronRight size={16}/>}<span>{n.label}</span>{item&&<small>{item.unit}</small>}
   </button>
   {expanded&&(item?<div className="accounting-detail lv-picker-detail">
    <strong>Langtext</strong><p>{item.longText?.trim()||'Kein Langtext vorhanden.'}</p>
    <button className="primary" type="button" onClick={()=>onSelect(item.id)}>Position übernehmen</button>
   </div>:n.children.map(child=>render(child,depth+1)))}
  </div>;
 };
 return <GuardedDialog className="modalback lv-picker-back" onDiscard={onClose}>{requestClose=><div className="modal lv-picker" role="dialog" aria-modal="true" aria-labelledby="lv-picker-title" onClick={e=>e.stopPropagation()}>
  <div className="modal-head"><h2 id="lv-picker-title">LV-Position auswählen</h2><button className="modal-close-x" onClick={requestClose} aria-label="Schließen"><X size={20}/></button></div>
  <input autoFocus aria-label="OZ, Kurztext oder Langtext suchen" placeholder="OZ, Kurztext oder Langtext suchen …" value={query} onChange={event=>{setQuery(event.target.value);setPreview('')}}/>
  <div className="lv-tree">{!!suggested.length&&!all&&!q?<><h3>Zum Bauteil passende Positionen</h3>
  {suggested.map(p=>render({key:p.id,position:p,label:p.oz+' – '+p.text,children:[]},0))}
  <button type="button" onClick={()=>setAll(true)}>Gesamtes LV durchsuchen</button></>:roots.map(n=>render(n,0))}{q&&!roots.some(matches)&&<p>Keine Position gefunden.</p>}</div>
 </div>}</GuardedDialog>;
}
