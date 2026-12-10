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
 const drag=useRef<{x:number;y:number;view:ExcerptView}|null>(null);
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
 const pan=(x:number,y:number,from=view)=>{
  if(!source||!from)return;
  const {w,h,cropWidth,cropHeight}=geometry(source,from.zoom);
  onChange({key,view:boundView(source,{...from,x:from.x+x*cropWidth/w,y:from.y+y*cropHeight/h})});
 };
 const zoom=(factor:number)=>{
  if(source&&view)onChange({key,view:boundView(source,{...view,zoom:clamp(view.zoom*factor,1,16)})});
 };
 return <div className="export-excerpt-body">
  {options.length>0?<><label>Plan für den Ausschnitt<select value={key} onChange={event=>onChange({key:event.target.value})}>
   <option value="">Ohne Planausschnitt</option>
   {options.map(option=><option key={excerptKey(option)} value={excerptKey(option)}>{option.plan.name} · Seite {option.page}</option>)}
  </select></label>
  {option&&<>{image&&!source?<p>Die Vorschau konnte nicht geladen werden.</p>:!source?<p role="status">Planvorschau wird geladen …</p>:null}
   <canvas ref={canvas} hidden={!source} aria-label={'Planvorschau für '+title}
    onPointerDown={event=>{if(view&&event.button===0){event.currentTarget.setPointerCapture(event.pointerId);drag.current={x:event.clientX,y:event.clientY,view}}}}
    onPointerMove={event=>{const start=drag.current;if(start)pan((start.x-event.clientX)/event.currentTarget.clientWidth,(start.y-event.clientY)/event.currentTarget.clientHeight,start.view)}}
    onLostPointerCapture={()=>{drag.current=null}}/>
   <div className="export-excerpt-tools">
    <button type="button" disabled={!view} onClick={()=>zoom(1.3)}>Vergrößern</button>
    <button type="button" disabled={!view} onClick={()=>zoom(1/1.3)}>Verkleinern</button>
    <button type="button" disabled={!view} onClick={()=>onChange({key})}>Zurücksetzen</button>
    {([['Nach links',-.12,0],['Nach rechts',.12,0],['Nach oben',0,-.12],['Nach unten',0,.12]] as const).map(([name,x,y])=><button type="button" key={name} disabled={!view} onClick={()=>pan(x,y)}>{name}</button>)}
   </div>
  </>}</>:<p>Für dieses Objekt ist keine Markierung auf einem Plan vorhanden.</p>}
 </div>;
}
