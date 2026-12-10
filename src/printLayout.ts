/** Shared A4 PDF layout. The official company logo is public/sbau-logo.svg. */
import {downloadBlob} from './pdfExport';
import {degrees,PDFDocument} from 'pdf-lib';
import {recordedContext,appendVectorPage} from './vectorPdf';
export const PAGE_WIDTH=1240;
export const PAGE_HEIGHT=1754;
const LEFT=64;
const HEADER_BOTTOM=160;
const reportHeaderRule=(lines:number)=>Math.max(149,124+22*lines);
const LOGO_MAX_WIDTH=330;
const LOGO_MAX_HEIGHT=79;
const fieldHeaders=new WeakMap<HTMLCanvasElement,string[]>();
export function setFieldHeader(canvas:HTMLCanvasElement,lines:string[]){fieldHeaders.set(canvas,lines);return fieldHeaderRule(lines)+19}
const fieldHeaderRule=(lines:string[])=>Math.max(149,105+lines.length*23+18);
let logoPromise:Promise<HTMLImageElement>|undefined;
function logoImage():Promise<HTMLImageElement>{
 return logoPromise??=(async()=>{
  const img=new Image();
  img.src=`${import.meta.env.BASE_URL}sbau-logo.svg`;
  await img.decode();
  if(!img.naturalWidth||!img.naturalHeight)throw new Error('Firmenlogo konnte nicht geladen werden');
  return img;
 })().catch(error=>{logoPromise=undefined;throw error});
}
export function newA4Page(){const canvas=document.createElement('canvas');canvas.width=PAGE_WIDTH;canvas.height=PAGE_HEIGHT;const ctx=recordedContext(canvas);if(!ctx)throw new Error('Canvas nicht verfügbar');ctx.fillStyle='#fff';ctx.fillRect(0,0,PAGE_WIDTH,PAGE_HEIGHT);return {canvas,ctx};}
type HeaderStyle={hideDate?:boolean;subtitle?:string;lines?:string[]};
export type PageHeader={title?:string;subtitle?:string;lines?:string[]};
export async function printHeader(ctx:CanvasRenderingContext2D,title:string,page:number,total:number,date=new Date(),style?:HeaderStyle){
 ctx.save();
 ctx.fillStyle='#fff';ctx.fillRect(0,0,PAGE_WIDTH,HEADER_BOTTOM);
 let textLeft=LEFT;
 try{
  const logo=await logoImage();
  const scale=Math.min(LOGO_MAX_WIDTH/logo.naturalWidth,LOGO_MAX_HEIGHT/logo.naturalHeight);
  const width=logo.naturalWidth*scale,height=logo.naturalHeight*scale;
  ctx.drawImage(logo,LEFT,36+(LOGO_MAX_HEIGHT-height)/2,width,height);
  textLeft=LEFT+LOGO_MAX_WIDTH+24;
 }catch{
  // Keep the export usable even if an SVG decoder cannot load the company logo.
  ctx.fillStyle='#172c40';ctx.font='bold 24px Arial';ctx.fillText('Sächsische Bau GmbH',LEFT,82);
  textLeft=LEFT+LOGO_MAX_WIDTH+24;
 }
 const right=PAGE_WIDTH-LEFT;
 const available=right-textLeft;
 ctx.fillStyle='#172c40';ctx.textAlign='left';ctx.font=fieldHeaders.has(ctx.canvas)?'bold 40px Arial':'bold 28px Arial';
 const name=title.trim()||'Dokument';
 let shown=name;
 while(shown.length>1&&ctx.measureText(shown).width>available){shown=shown.slice(0,-1)}
 if(shown!==name)shown=shown.replace(/\s+$/,'')+'…';
 ctx.fillText(shown,textLeft,72,available);
 const details=fieldHeaders.get(ctx.canvas);
 const lines=style?.lines||[];
 if(details){ctx.font='bold 20px Arial';ctx.fillStyle='#173650';details.forEach((line,i)=>ctx.fillText(line,textLeft,105+i*23,available));}
 ctx.font='19px Arial';ctx.fillStyle='#53677c';
 if(style?.subtitle)ctx.fillText(style.subtitle,textLeft,109,available);
 else if(!style?.hideDate)ctx.fillText(`Datum: ${date.toLocaleDateString('de-DE')}`,textLeft,details?105+details.length*23:109,available);
 lines.forEach((line,index)=>ctx.fillText(line,textLeft,131+index*22,available));
 ctx.textAlign='right';if(total>0&&!details)ctx.fillText(`Seite ${page} von ${total}`,right,details?fieldHeaderRule(details)-10:135);ctx.textAlign='left';
 ctx.fillStyle='#0874b7';ctx.fillRect(LEFT,details?fieldHeaderRule(details):reportHeaderRule(lines.length),PAGE_WIDTH-2*LEFT,4);
 ctx.restore();
}
export function printFooter(ctx:CanvasRenderingContext2D,page?:number,total?:number){
 ctx.save();
 ctx.fillStyle='#d9e1ea';ctx.fillRect(LEFT,1693,PAGE_WIDTH-2*LEFT,2);
 ctx.fillStyle='#53677c';ctx.font='17px Arial';ctx.textAlign='left';
 ctx.fillText('sbau.akte · Sächsische Bau GmbH',LEFT,1723);
 if(page&&total){ctx.textAlign='right';ctx.fillText(`Seite ${page} von ${total}`,PAGE_WIDTH-LEFT,1723)}
 ctx.restore();
}
const originals=new WeakMap<HTMLCanvasElement,{doc:PDFDocument;index:number}>();
export async function originalPdfPages(blob:Blob){const doc=await PDFDocument.load(await blob.arrayBuffer());return doc.getPageIndices().map(index=>{const c=document.createElement('canvas');originals.set(c,{doc,index});return c})}
export async function exportA4Canvases(
 pages:HTMLCanvasElement[],title:string,fileName:string,options?:{header:(page:HTMLCanvasElement)=>PageHeader}
){
 const doc=await PDFDocument.create();
 for(const [index,canvas] of pages.entries()){
  const original=originals.get(canvas);
  if(original&&!options){
   const [page]=await doc.copyPages(original.doc,[original.index]);doc.addPage(page);continue;
  }
  const surface=original?newA4Page():{canvas,ctx:recordedContext(canvas)};
  const number=index+1;
  const header=options?.header(canvas);
  if(header){
   await printHeader(surface.ctx,header.title||title,number,0,undefined,{hideDate:true,subtitle:header.subtitle,lines:header.lines});
   printFooter(surface.ctx,number,pages.length);
  }else{
   await printHeader(surface.ctx,title,number,pages.length);
   printFooter(surface.ctx);
  }
  const page=await appendVectorPage(doc,surface.canvas);
  if(original){
   const source=original.doc.getPage(original.index);
   if(!source.node.Contents())continue;
   const crop=source.getCropBox();
   const embedded=await doc.embedPage(source,{left:crop.x,bottom:crop.y,right:crop.x+crop.width,top:crop.y+crop.height});
   const angle=((source.getRotation().angle%360)+360)%360;
   const sideways=angle===90||angle===270;
   const w=sideways?embedded.height:embedded.width,h=sideways?embedded.width:embedded.height;
   const bottomMargin=37;
   const topMargin=Math.max(841.89-bottomMargin-710,(reportHeaderRule(header?.lines?.length||0)+32)*595.28/PAGE_WIDTH);
   const usableHeight=841.89-bottomMargin-topMargin;
   const scale=Math.min(534/w,usableHeight/h);
   const left=(595.28-w*scale)/2,bottom=bottomMargin+(usableHeight-h*scale)/2;
   page.drawPage(embedded,{x:left+(angle===180||angle===270?w*scale:0),y:bottom+(angle===90||angle===180?h*scale:0),
    width:embedded.width*scale,height:embedded.height*scale,rotate:degrees(-angle)});
  }
 }
 downloadBlob(new Blob([new Uint8Array(await doc.save())],{type:'application/pdf'}),fileName);
}
export function drawContained(ctx:CanvasRenderingContext2D,image:CanvasImageSource,width:number,height:number,top=190,bottom=1640){const availableWidth=PAGE_WIDTH-2*LEFT,availableHeight=bottom-top;const scale=Math.min(availableWidth/width,availableHeight/height);const w=width*scale,h=height*scale;ctx.drawImage(image,(PAGE_WIDTH-w)/2,top+(availableHeight-h)/2,w,h)}
