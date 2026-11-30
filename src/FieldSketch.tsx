import {ImagePlus,Maximize2,Minimize2,Trash2} from 'lucide-react';
import {notify,usePopupErrorState} from './dialogs';
import React,{useRef,useState} from 'react';
import {EditorTools,Undo2,Redo2,type EditorTool} from './EditorTools';
export type SketchPoint={x:number;y:number};
export type SketchMark={tool:EditorTool|'image';image?:string;points:SketchPoint[];color:string;width:number;fill?:boolean;opacity?:number;text?:string};
async function decodeSketchImage(source:string){const image=new Image();image.src=source;await image.decode();return image}
export async function paintSketch(ctx:CanvasRenderingContext2D,marks:SketchMark[],loadImage=decodeSketchImage){for(const m of marks){const a=m.points[0],b=m.points[m.points.length-1];if(!a||!b)continue;ctx.save();ctx.strokeStyle=m.color;ctx.fillStyle=m.color;ctx.lineWidth=m.width;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();if(m.tool==='image'){if(m.image){const img=await loadImage(m.image);ctx.drawImage(img,a.x,a.y,b.x-a.x,b.y-a.y)}}else if(m.tool==='text'){ctx.font='24px Arial';ctx.fillText(m.text||'',a.x,a.y)}else if(m.tool==='circle'){ctx.arc((a.x+b.x)/2,(a.y+b.y)/2,Math.hypot(b.x-a.x,b.y-a.y)/2,0,Math.PI*2);if(m.fill){ctx.globalAlpha=m.opacity??.3;ctx.fill();ctx.globalAlpha=1}ctx.stroke()}else if(m.tool==='rectangle'){if(m.fill){ctx.globalAlpha=m.opacity??.3;ctx.fillRect(a.x,a.y,b.x-a.x,b.y-a.y);ctx.globalAlpha=1}ctx.strokeRect(a.x,a.y,b.x-a.x,b.y-a.y)}else{ctx.moveTo(a.x,a.y);if(m.tool==='pen'){for(const p of m.points)ctx.lineTo(p.x,p.y);if(m.points.length===1)ctx.lineTo(a.x+.1,a.y)}else ctx.lineTo(b.x,b.y);if(m.tool==='arrow'){const t=Math.atan2(b.y-a.y,b.x-a.x);for(const d of [-.5,.5]){ctx.moveTo(b.x,b.y);ctx.lineTo(b.x-18*Math.cos(t+d),b.y-18*Math.sin(t+d))}}ctx.stroke()}ctx.restore()}}
export default function FieldSketch({marks,onChange,expanded,onExpandedChange}:{marks:SketchMark[];onChange:(m:SketchMark[])=>void;expanded:boolean;onExpandedChange:(expanded:boolean)=>void}){const canvas=useRef<HTMLCanvasElement>(null),draft=useRef<SketchMark|null>(null),pointer=useRef<number|null>(null);const [imageError,setImageError]=usePopupErrorState(),[imageBusy,setImageBusy]=useState(false);const [tool,setTool]=useState<EditorTool>('pen'),[color,setColor]=useState('#172c40'),[width,setWidth]=useState(3),[text,setText]=useState(''),[undo,setUndo]=useState<SketchMark[][]>([]),[redo,setRedo]=useState<SketchMark[][]>([]);const [fill,setFill]=useState(false),[opacity,setOpacity]=useState(.3);const generation=useRef(0);
 const imageCache=useRef(new Map<string,Promise<HTMLImageElement>>());
 const loadImage=(source:string)=>{
  let image=imageCache.current.get(source);
  if(!image){image=decodeSketchImage(source);imageCache.current.set(source,image)}
  return image;
 };
 const closeExpanded=useRef<HTMLButtonElement>(null);
 React.useEffect(()=>{if(expanded)closeExpanded.current?.focus()},[expanded]);
 const [selected,setSelected]=useState(-1);
 const gesture=useRef<{index:number;start:SketchPoint;original:SketchMark;resize:boolean}|null>(null);
 const draftImage=useRef<SketchMark|null>(null);
 const imageMark=marks[selected]?.tool==='image'?marks[selected]:null;
 const renderMarks=()=>{
  const current=gesture.current,preview=draftImage.current;
  return current&&preview?marks.map((mark,index)=>index===current.index?preview:mark):draft.current?[...marks,draft.current]:marks;
 };
const draw=()=>{const n=++generation.current;const buffer=document.createElement('canvas');buffer.width=1000;buffer.height=700;const c=buffer.getContext('2d');if(!c)return;void paintSketch(c,renderMarks(),loadImage).then(()=>{if(n!==generation.current)return;const target=canvas.current?.getContext('2d');target?.clearRect(0,0,1000,700);target?.drawImage(buffer,0,0);
 if(target&&tool==='select'){
  const image=draftImage.current||imageMark;
  if(image){
   const [a,b]=image.points;
   target.strokeStyle='#1768ae';target.lineWidth=3;
   target.strokeRect(a.x,a.y,b.x-a.x,b.y-a.y);
   target.fillStyle='#1768ae';
   const handle=1000/(canvas.current?.clientWidth||1000)*11;
   target.fillRect(b.x-handle,b.y-handle,2*handle,2*handle);
  }
 }}).catch(err=>setImageError(String(err)))};React.useEffect(draw,[marks,tool,selected,expanded]);const commit=(next:SketchMark[])=>{setUndo(v=>[...v,marks]);setRedo([]);onChange(next)};const point=(e:React.PointerEvent<HTMLCanvasElement>)=>{const r=e.currentTarget.getBoundingClientRect();return {x:(e.clientX-r.left)*1000/r.width,y:(e.clientY-r.top)*700/r.height}};return <div className={'field-sketch'+(expanded?' field-sketch-expanded':'')} aria-label="Aufmaßskizze">
 <div className="field-sketch-toolbar"><EditorTools tools={['select','pen','line','rectangle','circle','arrow','text'] as const} value={tool as Exclude<EditorTool,'navigate'>} onChange={setTool}/>
 <button type="button" className="field-sketch-expand" ref={closeExpanded} onClick={()=>onExpandedChange(!expanded)}>{expanded?<><Minimize2 size={17}/> Zur Leistung</>:<><Maximize2 size={17}/> Skizze vergrößern</>}</button></div>
 <div className="field-sketch-controls"><label className="tool" title="Foto in Skizze einfügen"><ImagePlus size={17}/><span>Foto einfügen</span><input aria-label="Foto in Skizze einfügen" type="file" accept="image/*" disabled={imageBusy} onChange={async e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;setImageBusy(true);setImageError('');const url=URL.createObjectURL(f);try{const img=new Image();img.src=url;await img.decode();const scale=Math.min(900/img.width,600/img.height,1);const w=img.width*scale,h=img.height*scale;const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));c.getContext('2d')!.drawImage(img,0,0,c.width,c.height);setSelected(marks.length);setTool('select');commit([...marks,{tool:'image',image:c.toDataURL('image/jpeg',.9),points:[{x:50,y:50},{x:50+w,y:50+h}],color:'#000000',width:1}])}catch(err){setImageError('Foto konnte nicht eingefügt werden: '+String(err))}finally{URL.revokeObjectURL(url);setImageBusy(false)}}}/></label>{imageError&&<p role="alert">{imageError}</p>}<label>Farbe <input type="color" value={color} onChange={e=>setColor(e.target.value)}/></label><label><input type="checkbox" checked={fill} onChange={e=>setFill(e.target.checked)}/> Fläche füllen</label><label>Deckkraft<input type="range" min="0.1" max="1" step="0.1" value={opacity} onChange={e=>setOpacity(Number(e.target.value))}/></label><label>Strichstärke <select value={width} onChange={e=>setWidth(Number(e.target.value))}>{[1,3,5,8].map(n=><option key={n}>{n}</option>)}</select></label><button type="button" aria-label="Rückgängig" title="Rückgängig" disabled={!undo.length} onClick={()=>{setSelected(-1);setRedo(v=>[...v,marks]);onChange(undo[undo.length-1]);setUndo(v=>v.slice(0,-1))}}><Undo2 size={16}/></button><button type="button" aria-label="Wiederholen" title="Wiederholen" disabled={!redo.length} onClick={()=>{setSelected(-1);setUndo(v=>[...v,marks]);onChange(redo[redo.length-1]);setRedo(v=>v.slice(0,-1))}}><Redo2 size={16}/></button><button type="button" disabled={!marks.length} onClick={()=>{setSelected(-1);commit([])}}>Skizze leeren</button>
 {tool==='select'&&imageMark&&<button type="button" title="Foto aus Skizze löschen" aria-label="Foto aus Skizze löschen" onClick={()=>{commit(marks.filter((_,i)=>i!==selected));setSelected(-1)}}><Trash2 size={17}/></button>}</div>{tool==='text'&&<input placeholder="Beschriftung / Maß eingeben, dann Zeichenfläche antippen" value={text} onChange={e=>setText(e.target.value)}/>}<div className="field-sketch-paper"><canvas ref={canvas} width={1000} height={700} aria-label="Zeichenfläche Feldaufmaß" onPointerDown={e=>{if(pointer.current!==null||e.button!==0)return;const p=point(e);
 if(tool==='select'){
  const nearHandle=(mark:SketchMark)=>{
   const end=mark.points[1],bounds=e.currentTarget.getBoundingClientRect();
   const radius=e.pointerType==='mouse'?13:28;
   return Math.hypot((p.x-end.x)*bounds.width/1000,(p.y-end.y)*bounds.height/700)<radius;
  };
  const index=imageMark&&nearHandle(imageMark)?selected:marks.map((mark,index)=>({mark,index})).reverse().find(({mark})=>{
   if(mark.tool!=='image')return false;
   const [a,b]=mark.points;
   return p.x>=a.x&&p.x<=b.x&&p.y>=a.y&&p.y<=b.y;
  })?.index??-1;
  setSelected(index);
  if(index>=0){
   const original=marks[index];
   gesture.current={index,start:p,original,resize:index===selected&&nearHandle(original)};
   pointer.current=e.pointerId;
   e.currentTarget.setPointerCapture(e.pointerId);
  }
  return;
 }
 if(tool==='text'){if(text.trim())commit([...marks,{tool,points:[p],color,width,text}]);return}pointer.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);draft.current={tool,points:[p],color,width,fill,opacity};draw()}} onPointerMove={e=>{if(pointer.current!==e.pointerId)return;
 const p=point(e);
 const drag=gesture.current;
 if(drag){
  const [a,b]=drag.original.points;
  const dx=p.x-drag.start.x,dy=p.y-drag.start.y;
  const w=b.x-a.x,h=b.y-a.y;
  if(drag.resize){
   const requested=1+(dx*w+dy*h)/(w*w+h*h);
   const maximum=Math.min((1000-a.x)/w,(700-a.y)/h);
   const scale=Math.min(maximum,Math.max(32/Math.max(w,h),requested));
   draftImage.current={...drag.original,points:[a,{x:a.x+w*scale,y:a.y+h*scale}]};
  }else{
   const x=Math.max(0,Math.min(1000-w,a.x+dx)),y=Math.max(0,Math.min(700-h,a.y+dy));
   draftImage.current={...drag.original,points:[{x,y},{x:x+w,y:y+h}]};
  }
  draw();return;
 }
 if(!draft.current)return;
 if(tool==='pen')draft.current.points.push(p);else draft.current.points=[draft.current.points[0],p];draw()}} onPointerUp={e=>{if(pointer.current!==e.pointerId)return;
 if(gesture.current){
  const {index}=gesture.current,mark=draftImage.current;
  gesture.current=null;draftImage.current=null;pointer.current=null;
  if(mark)commit(marks.map((item,i)=>i===index?mark:item));
  else draw();
  return;
 }
 if(!draft.current)return;
 const m=draft.current;m.points.push(point(e));draft.current=null;pointer.current=null;commit([...marks,m])}} onPointerCancel={()=>{draft.current=null;gesture.current=null;draftImage.current=null;pointer.current=null;draw()}}/></div><button type="button" onClick={()=>notify('Mit „Auswählen“ ein Foto antippen, zum Verschieben ziehen und über die blaue Ecke skalieren. Über das Papierkorb-Symbol lässt sich das Foto aus der Skizze entfernen.')}>Hilfe zur Skizze</button></div>}
