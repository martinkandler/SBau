import {useEffect,useRef,useState} from 'react';
import {getDocument} from 'pdfjs-dist';
import {imageFromBlob} from './pdfExport';
import type {Plan,PlanArea} from './db';

export type ExcerptOption={plan:Plan;page:number;markers:PlanArea[]};
export type ExcerptView={zoom:number;x:number;y:number};
export type ExcerptConfig={key:string;view?:ExcerptView};
const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value));
export const excerptKey=(option:ExcerptOption)=>option.plan.id+':'+option.page;
const aspect=2;
const width=1000,height=width/aspect;

export function excerptOptions(plans:Plan[],markers:PlanArea[]){
 const options=new Map<string,ExcerptOption>();
 for(const marker of markers){
  const plan=plans.find(plan=>plan.id===marker.planId);
  if(!plan||!marker.points.length)continue;
  const option={plan,page:marker.page,markers:[] as PlanArea[]};
  const key=excerptKey(option);
  if(!options.has(key))options.set(key,option);
  options.get(key)!.markers.push(marker);
 }
 return [...options.values()].sort((a,b)=>
  Number(!!a.plan.level&&a.plan.level!=='overview')-Number(!!b.plan.level&&b.plan.level!=='overview')||
  a.plan.name.localeCompare(b.plan.name,'de',{numeric:true})||a.page-b.page);
}

export async function excerptSource({plan,page}:ExcerptOption){
 if(plan.mime!=='application/pdf'&&!/\.pdf$/i.test(plan.name))return imageFromBlob(plan.blob);
 const task=getDocument({data:new Uint8Array(await plan.blob.arrayBuffer())});
 try{
  const sheet=await (await task.promise).getPage(page);
  const natural=sheet.getViewport({scale:1});
  const viewport=sheet.getViewport({scale:2400/Math.max(natural.width,natural.height)});
  const canvas=document.createElement('canvas');
  canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
  const canvasContext=canvas.getContext('2d');
  if(!canvasContext)throw Error('Keine Zeichenfläche verfügbar.');
  await sheet.render({canvasContext,viewport}).promise;
  return canvas;
 }finally{await task.destroy()}
}
type Surface=Awaited<ReturnType<typeof excerptSource>>;
function geometry(source:Surface,zoom:number){
 const w=source instanceof HTMLImageElement?source.naturalWidth:source.width;
 const h=source instanceof HTMLImageElement?source.naturalHeight:source.height;
 const cropWidth=Math.min(w,h*aspect)/zoom;
 return {w,h,cropWidth,cropHeight:cropWidth/aspect};
}
export function defaultExcerptView(source:Surface,option:ExcerptOption):ExcerptView{
 const points=option.markers.flatMap(marker=>marker.points);
 const left=Math.min(...points.map(p=>p.x)),right=Math.max(...points.map(p=>p.x));
 const top=Math.min(...points.map(p=>p.y)),bottom=Math.max(...points.map(p=>p.y));
 const {w,h,cropWidth,cropHeight}=geometry(source,1);
 return {x:(left+right)/2,y:(top+bottom)/2,
  zoom:clamp(Math.min(cropWidth/Math.max(1,(right-left)*w*1.35),cropHeight/Math.max(1,(bottom-top)*h*1.35)),1,4)};
}
function boundView(source:Surface,view:ExcerptView):ExcerptView{
 const {w,h,cropWidth,cropHeight}=geometry(source,view.zoom);
 return {...view,x:clamp(view.x,cropWidth/2/w,1-cropWidth/2/w),y:clamp(view.y,cropHeight/2/h,1-cropHeight/2/h)};
}
export function paintExcerpt(canvas:HTMLCanvasElement,source:Surface,option:ExcerptOption,view:ExcerptView,label:string){
 const {w,h,cropWidth,cropHeight}=geometry(source,view.zoom);
 const center=boundView(source,view);
 const left=center.x*w-cropWidth/2,top=center.y*h-cropHeight/2;
 canvas.width=width;canvas.height=height;
 const ctx=canvas.getContext('2d');
 if(!ctx)return;
 ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);
 ctx.drawImage(source,left,top,cropWidth,cropHeight,0,0,width,height);
 for(const marker of option.markers){
  const points=marker.points.map(point=>({x:(point.x*w-left)*width/cropWidth,y:(point.y*h-top)*height/cropHeight}));
  const color=/^#[0-9a-f]{6}$/i.test(marker.color||'')?marker.color!:'#2674c7';
  ctx.strokeStyle=color;ctx.lineWidth=4;ctx.beginPath();
  const first=points[0];
  if(marker.markerType==='pin'||points.length===1){
   ctx.arc(first.x,first.y,13,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
   ctx.strokeStyle='#fff';ctx.stroke();
  }else{
   ctx.moveTo(first.x,first.y);points.slice(1).forEach(point=>ctx.lineTo(point.x,point.y));
   ctx.closePath();ctx.fillStyle=color+'45';ctx.fill();ctx.stroke();
  }
  const x=points.reduce((sum,p)=>sum+p.x,0)/points.length;
  const y=points.reduce((sum,p)=>sum+p.y,0)/points.length;
  ctx.font='bold 22px Arial';const textWidth=Math.min(300,ctx.measureText(label).width+14);
  ctx.fillStyle='#fff';ctx.fillRect(x-textWidth/2,y-46,textWidth,27);
  ctx.textAlign='center';ctx.fillStyle='#172c40';ctx.fillText(label,x,y-25,textWidth-12);
 }
}

export default function PlanExcerpt({title,label,options,config,onChange}:{
 title:string;label:string;options:ExcerptOption[];config?:ExcerptConfig;onChange:(config:ExcerptConfig)=>void;
}){
 const key=config?.key??(options[0]?excerptKey(options[0]):'');
 const option=options.find(option=>excerptKey(option)===key);
 const [loaded,setLoaded]=useState<{blob:Blob;page:number;source?:Surface}>();
 const canvas=useRef<HTMLCanvasElement>(null);
 const pointers=useRef(new Map<number,{x:number;y:number}>());
 const gesture=useRef<{view:ExcerptView;x:number;y:number;distance:number}|null>(null);
 const image=loaded&&option&&loaded.blob===option.plan.blob&&loaded.page===option.page?loaded:undefined;
 const source=image?.source;
 const view=source&&option?(config?.view||defaultExcerptView(source,option)):undefined;
 useEffect(()=>{
  if(!option)return;
  let active=true;
  const finish=(source?:Surface)=>{if(active)setLoaded({blob:option.plan.blob,page:option.page,source})};
  void excerptSource(option).then(finish,()=>finish());
  return()=>{active=false};
 },[option?.plan.blob,option?.page]);
 useEffect(()=>{
  if(canvas.current&&source&&option&&view)paintExcerpt(canvas.current,source,option,view,label);
 },[source,option,view,label]);
 const currentView=useRef(view);
 currentView.current=view;
 const transform=(before:ExcerptView,factor:number,from:{x:number;y:number},to=from)=>{
  if(!source)return;
  const previous=boundView(source,before);
  const old=geometry(source,previous.zoom);
  const zoom=clamp(previous.zoom*factor,1,16),next=geometry(source,zoom);
  const updated=boundView(source,{zoom,
   x:previous.x+((from.x-.5)*old.cropWidth-(to.x-.5)*next.cropWidth)/old.w,
   y:previous.y+((from.y-.5)*old.cropHeight-(to.y-.5)*next.cropHeight)/old.h});
  currentView.current=updated;
  onChange({key,view:updated});
 };
 const position=(surface:HTMLCanvasElement,x:number,y:number)=>{
  const rect=surface.getBoundingClientRect();
  return {x:(x-rect.left)/rect.width,y:(y-rect.top)/rect.height};
 };
 const wheel=useRef<(event:WheelEvent)=>void>(()=>{});
 wheel.current=event=>{
  if(!currentView.current||!canvas.current||!event.deltaY)return;
  event.preventDefault();
  const surface=canvas.current;
  const delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?surface.clientHeight:1);
  transform(currentView.current,Math.exp(-delta*.002),position(surface,event.clientX,event.clientY));
 };
 useEffect(()=>{
  const surface=canvas.current;
  if(!surface)return;
  const listener=(event:WheelEvent)=>wheel.current(event);
  surface.addEventListener('wheel',listener,{passive:false});
  return()=>surface.removeEventListener('wheel',listener);
 },[!!option]);
 useEffect(()=>{pointers.current.clear();gesture.current=null},[key]);
 const measure=()=>{
  const [a,b]=pointers.current.values();
  return a&&(b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}:{...a,distance:0});
 };
 const begin=()=>{
  const point=measure(),before=currentView.current;
  gesture.current=point&&before?{...point,view:before}:null;
 };
 const release=(pointerId:number)=>{if(pointers.current.delete(pointerId))begin()};
 return <div className="export-excerpt-body">
  {options.length>0?<><label>Plan für den Ausschnitt<select value={key} onChange={event=>onChange({key:event.target.value})}>
   <option value="">Ohne Planausschnitt</option>
   {options.map(option=><option key={excerptKey(option)} value={excerptKey(option)}>{option.plan.name} · Seite {option.page}</option>)}
  </select></label>
  {option&&<>{image&&!source?<p>Die Vorschau konnte nicht geladen werden.</p>:!source?<p role="status">Planvorschau wird geladen …</p>:null}
   <canvas ref={canvas} hidden={!source} tabIndex={source?0:undefined} aria-label={'Planvorschau für '+title}
    onPointerDown={event=>{
     if(!currentView.current||event.button!==0||pointers.current.size>=2)return;
     event.currentTarget.setPointerCapture(event.pointerId);
     pointers.current.set(event.pointerId,{x:event.clientX,y:event.clientY});
     begin();
    }}
    onPointerMove={event=>{
     const initial=gesture.current;
     if(!initial||!pointers.current.has(event.pointerId))return;
     pointers.current.set(event.pointerId,{x:event.clientX,y:event.clientY});
     const now=measure();
     if(!now)return;
     const surface=event.currentTarget;
     transform(initial.view,initial.distance?now.distance/initial.distance:1,
      position(surface,initial.x,initial.y),position(surface,now.x,now.y));
    }}
    onPointerUp={event=>release(event.pointerId)}
    onPointerCancel={event=>release(event.pointerId)}
    onLostPointerCapture={event=>release(event.pointerId)}
    onKeyDown={event=>{
     const before=currentView.current;
     if(!before)return;
     const offsets:Record<string,{x:number;y:number}>={ArrowLeft:{x:.62,y:.5},ArrowRight:{x:.38,y:.5},ArrowUp:{x:.5,y:.62},ArrowDown:{x:.5,y:.38}};
     const offset=offsets[event.key];
     if(!offset&&event.key!=='+'&&event.key!=='-')return;
     event.preventDefault();
     transform(before,event.key==='+'?1.3:event.key==='-'?1/1.3:1,{x:.5,y:.5},offset);
    }}/>
  </>}</>:<p>Für dieses Objekt ist keine Markierung auf einem Plan vorhanden.</p>}
 </div>;
}
