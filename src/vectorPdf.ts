import {PDFDocument,StandardFonts,rgb,type PDFPage,type PDFFont} from 'pdf-lib';
const S=595.28/1240,H=841.89;
type Job=(doc:PDFDocument,p:PDFPage,normal:PDFFont,bold:PDFFont)=>Promise<void>|void;
const jobs=new WeakMap<HTMLCanvasElement,Job[]>();
const color=(v:string|CanvasGradient|CanvasPattern)=>{const s=String(v);const h=/^#([0-9a-f]{6})$/i.exec(s);const short=/^#([0-9a-f]{3})$/i.exec(s);const n=h?h[1]:short?short[1].split('').map(x=>x+x).join(''):s==='white'?'ffffff':'000000';return rgb(parseInt(n.slice(0,2),16)/255,parseInt(n.slice(2,4),16)/255,parseInt(n.slice(4,6),16)/255)};
export function safeText(s:string,f:PDFFont){return Array.from(s).map(c=>{try{f.encodeText(c);return c}catch{return c==='\u202f'?' ':'?'}}).join('')}
export function vectorContext(canvas:HTMLCanvasElement,ctx:CanvasRenderingContext2D){const list:Job[]=[];jobs.set(canvas,list);let path:{x:number;y:number;move:boolean}[]=[];let arc:{x:number;y:number;r:number}|undefined;
return new Proxy(ctx,{get(t,k){const original=Reflect.get(t,k,t);if(typeof original!=='function')return original;return (...a:any[])=>{const m=t.getTransform(),pt=(x:number,y:number)=>({x:(m.a*x+m.c*y+m.e)*S,y:H-(m.b*x+m.d*y+m.f)*S}),scale=Math.hypot(m.a,m.b)*S,fill=color(t.fillStyle),stroke=color(t.strokeStyle),alpha=t.globalAlpha,thick=t.lineWidth*scale;
if(k==='fillText'){const [text,x,y,max]=a;const q=pt(x,y),size=(Number(/([\d.]+)px/.exec(t.font)?.[1])||20)*scale,heavy=/bold|[6-9]00/.test(t.font),align=t.textAlign;list.push((_d,p,n,b)=>{const f=heavy?b:n,txt=safeText(String(text),f),w=f.widthOfTextAtSize(txt,size),limit=max?max*scale:w,actual=Math.min(w,limit);p.drawText(txt,{x:q.x-(align==='right'||align==='end'?actual:align==='center'?actual/2:0),y:q.y,size:w>limit?size*limit/w:size,font:f,color:fill,opacity:alpha})})}
if(k==='fillRect'||k==='strokeRect'){const [x,y,w,h]=a,q=pt(x,y),r=pt(x+w,y+h);list.push((_d,p)=>p.drawRectangle({x:Math.min(q.x,r.x),y:Math.min(q.y,r.y),width:Math.abs(r.x-q.x),height:Math.abs(r.y-q.y),...(k==='fillRect'?{color:fill,opacity:alpha}:{borderColor:stroke,borderWidth:thick,borderOpacity:alpha})}))}
if(k==='beginPath'){path=[];arc=undefined}if(k==='moveTo'||k==='lineTo')path.push({...pt(a[0],a[1]),move:k==='moveTo'});if(k==='arc')arc={...pt(a[0],a[1]),r:a[2]*scale};
if(k==='stroke'||k==='fill'){const points=path.slice(),circle=arc;list.push((_d,p)=>{if(circle)p.drawCircle({x:circle.x,y:circle.y,size:circle.r,...(k==='fill'?{color:fill,opacity:alpha}:{borderColor:stroke,borderWidth:thick,borderOpacity:alpha})});else if(k==='stroke')for(let i=1;i<points.length;i++)if(!points[i].move)p.drawLine({start:points[i-1],end:points[i],thickness:thick,color:stroke,opacity:alpha})})}
if(k==='drawImage'){const [img,...args]=a;const iw=img.naturalWidth||img.videoWidth||img.width,ih=img.naturalHeight||img.videoHeight||img.height;const [x,y,w=iw,h=ih]=args.length===8?args.slice(4):args;const q=pt(x,y),r=pt(x+w,y+h);const c=document.createElement('canvas');c.width=args.length===8?args[2]:iw;c.height=args.length===8?args[3]:ih;const cx=c.getContext('2d')!;if(args.length===8)cx.drawImage(img,args[0],args[1],args[2],args[3],0,0,c.width,c.height);else cx.drawImage(img,0,0);const data=c.toDataURL('image/png');list.push(async(d,p)=>{const image=await d.embedPng(data);p.drawImage(image,{x:Math.min(q.x,r.x),y:Math.min(q.y,r.y),width:Math.abs(r.x-q.x),height:Math.abs(r.y-q.y),opacity:alpha})})}
return original.apply(t,a)}} ,set(t,k,v){return Reflect.set(t,k,v,t)}}) as CanvasRenderingContext2D}
const contexts=new WeakMap<HTMLCanvasElement,CanvasRenderingContext2D>();
export function recordedContext(c:HTMLCanvasElement){let ctx=contexts.get(c);if(!ctx){ctx=vectorContext(c,c.getContext('2d')!);contexts.set(c,ctx)}return ctx}
export function addJpeg(page:HTMLCanvasElement,data:ArrayBuffer,x:number,y:number,width:number,height:number){
 jobs.get(page)!.push(async(doc,p)=>{
  const image=await doc.embedJpg(data);
  p.drawImage(image,{x:x*S,y:H-(y+height)*S,width:width*S,height:height*S});
 });
}
export async function appendVectorPage(doc:PDFDocument,c:HTMLCanvasElement){const p=doc.addPage([595.28,H]),normal=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold);for(const job of jobs.get(c)||[])await job(doc,p,normal,bold);return p}
