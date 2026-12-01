import {useEffect,useRef,useState,type PointerEvent} from 'react';
import {defaultCoverView,type CoverView} from './projectCover';

export default function CoverPicture({url,view=defaultCoverView,className,onPan}:{
 url:string;view?:CoverView;className?:string;onPan?:(view:CoverView)=>void;
}){
 const frame=useRef<HTMLDivElement>(null);
 const drag=useRef<{id:number;startX:number;startY:number;view:CoverView}|null>(null);
 const [size,setSize]=useState({width:0,height:0});
 const [source,setSource]=useState({url:'',width:0,height:0});
 useEffect(()=>{
  const element=frame.current;
  if(!element)return;
  const measure=()=>setSize({width:element.clientWidth,height:element.clientHeight});
  measure();
  const observer=new ResizeObserver(measure);
  observer.observe(element);
  return()=>observer.disconnect();
 },[]);
 const ready=source.url===url&&source.width>0&&source.height>0&&size.width>0&&size.height>0;
 const ratios=[size.width/source.width,size.height/source.height];
 const cover=Math.max(...ratios),contain=Math.min(...ratios);
 const scale=view.zoom<100?contain+(cover-contain)*view.zoom/100:cover*view.zoom/100;
 const width=source.width*scale,height=source.height*scale;
 const travelX=size.width-width,travelY=size.height-height;
 const startPan=(event:PointerEvent<HTMLDivElement>)=>{
  if(!onPan||!event.isPrimary||event.button!==0||!ready)return;
  event.currentTarget.setPointerCapture(event.pointerId);
  drag.current={id:event.pointerId,startX:event.clientX,startY:event.clientY,view};
 };
 const movePan=(event:PointerEvent<HTMLDivElement>)=>{
  const origin=drag.current;
  if(!onPan||!origin||origin.id!==event.pointerId)return;
  const position=(start:number,delta:number,travel:number)=>
   Math.abs(travel)<1?start:Math.min(100,Math.max(0,Math.round(start+100*delta/travel)));
  onPan({
   ...origin.view,
   x:position(origin.view.x,event.clientX-origin.startX,travelX),
   y:position(origin.view.y,event.clientY-origin.startY,travelY),
  });
 };
 return <div ref={frame} className={className} onPointerDown={startPan} onPointerMove={movePan}
  onLostPointerCapture={()=>{drag.current=null}}>
  <img src={url} alt={onPan?'Vorschau des Titelbilds':''} draggable={false}
   onLoad={event=>setSource({url,width:event.currentTarget.naturalWidth,height:event.currentTarget.naturalHeight})}
   style={ready?{width,height,left:travelX*view.x/100,top:travelY*view.y/100}:{visibility:'hidden'}}/>
 </div>;
}
