import {useEffect,useRef,type RefObject} from 'react';
import {RenderingCancelledException,type PDFPageProxy,type RenderTask} from 'pdfjs-dist';

const OVERSCAN=96;
const MAX_PIXELS=6_000_000;
const MAX_EDGE=4096;

type Props={
 page:PDFPageProxy;
 viewportRef:RefObject<HTMLDivElement>;
 view?:object|number;
};

/** Draw the visible part of a PDF directly from its page at the current display scale. */
export default function PdfPlanDetail({page,viewportRef,view}:Props){
 const layerRef=useRef<HTMLDivElement>(null);
 const scheduleRef=useRef<()=>void>();
 useEffect(()=>{
  const layer=layerRef.current;
  const container=viewportRef.current;
  if(!layer||!container)return;
  const natural=page.getViewport({scale:1});
  let timer=0;
  let task:RenderTask|undefined;
  let displayed:HTMLCanvasElement|undefined;
  let generation=0;

  const render=async(version:number)=>{
   const sheet=layer.getBoundingClientRect();
   const box=container.getBoundingClientRect();
   if(sheet.width<=1||sheet.height<=1||box.width<=1||box.height<=1)return;
   const boxLeft=box.left+container.clientLeft;
   const boxTop=box.top+container.clientTop;
   const left=Math.max(0,boxLeft-sheet.left-OVERSCAN);
   const top=Math.max(0,boxTop-sheet.top-OVERSCAN);
   const right=Math.min(sheet.width,boxLeft+container.clientWidth-sheet.left+OVERSCAN);
   const bottom=Math.min(sheet.height,boxTop+container.clientHeight-sheet.top+OVERSCAN);
   const width=right-left,height=bottom-top;
   if(width<=0||height<=0)return;

   const density=Math.min(window.devicePixelRatio||1,
    (MAX_EDGE-2)/width,(MAX_EDGE-2)/height,Math.sqrt((MAX_PIXELS-4*MAX_EDGE)/(width*height)));
   const x=Math.floor(left*density),y=Math.floor(top*density);
   const canvas=document.createElement('canvas');
   canvas.width=Math.ceil(right*density)-x;
   canvas.height=Math.ceil(bottom*density)-y;
   const context=canvas.getContext('2d',{alpha:false});
   if(!context)return;

   const viewport=page.getViewport({scale:sheet.width/natural.width*density});
   let published=false;
   try{
    const pending=page.render({canvasContext:context,viewport,transform:[1,0,0,1,-x,-y]});
    task=pending;
    await pending.promise;
    if(version!==generation)return;
    canvas.style.left=`${100*x/(sheet.width*density)}%`;
    canvas.style.top=`${100*y/(sheet.height*density)}%`;
    canvas.style.width=`${100*canvas.width/(sheet.width*density)}%`;
    canvas.style.height=`${100*canvas.height/(sheet.height*density)}%`;
    layer.replaceChildren(canvas);
    if(displayed)displayed.width=displayed.height=0;
    displayed=canvas;
    published=true;
   }catch(error){
    if(version===generation&&!(error instanceof RenderingCancelledException)){
     console.warn('Detailansicht des Plans konnte nicht gezeichnet werden.',error);
    }
   }finally{
    if(!published)canvas.width=canvas.height=0;
    if(version===generation)task=undefined;
   }
  };

  const schedule=()=>{
   const version=++generation;
   task?.cancel();
   window.clearTimeout(timer);
   timer=window.setTimeout(()=>void render(version),85);
  };
  scheduleRef.current=schedule;
  const observer=new ResizeObserver(schedule);
  observer.observe(container);
  observer.observe(layer);
  container.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule);
  schedule();
  return()=>{
   scheduleRef.current=undefined;
   generation++;
   task?.cancel();
   window.clearTimeout(timer);
   observer.disconnect();
   container.removeEventListener('scroll',schedule);
   window.removeEventListener('resize',schedule);
   layer.replaceChildren();
   if(displayed)displayed.width=displayed.height=0;
  };
 },[page,viewportRef]);
 useEffect(()=>scheduleRef.current?.(),[view]);

 return <div ref={layerRef} className="pdf-plan-detail" aria-hidden="true"/>;
}
