/** Shared A4 PDF layout. The official company logo is public/sbau-logo.svg. */
import {downloadBlob} from './pdfExport';
import {PDFDocument} from 'pdf-lib';
import {recordedContext,appendVectorPage} from './vectorPdf';
export const PAGE_WIDTH=1240;
export const PAGE_HEIGHT=1754;
const LEFT=64;
const HEADER_BOTTOM=160;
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
type HeaderStyle={hideDate?:boolean;subtitle?:string};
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
 if(details){ctx.font='bold 20px Arial';ctx.fillStyle='#173650';details.forEach((line,i)=>ctx.fillText(line,textLeft,105+i*23,available));}
 ctx.font='19px Arial';ctx.fillStyle='#53677c';
 if(style?.subtitle)ctx.fillText(style.subtitle,textLeft,109,available);
 else if(!style?.hideDate)ctx.fillText(`Datum: ${date.toLocaleDateString('de-DE')}`,textLeft,details?105+details.length*23:109,available);
 ctx.textAlign='right';if(total>0&&!details)ctx.fillText(`Seite ${page} von ${total}`,right,details?fieldHeaderRule(details)-10:135);ctx.textAlign='left';
 ctx.fillStyle='#0874b7';ctx.fillRect(LEFT,details?fieldHeaderRule(details):149,PAGE_WIDTH-2*LEFT,4);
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
async function printCoverLogo(ctx:CanvasRenderingContext2D){
 try{
  const logo=await logoImage();
  const scale=Math.min(495/logo.naturalWidth,115/logo.naturalHeight);
  const width=logo.naturalWidth*scale,height=logo.naturalHeight*scale;
  ctx.drawImage(logo,(PAGE_WIDTH-width)/2,1625-height,width,height);
 }catch{
  ctx.save();ctx.textAlign='center';ctx.font='bold 30px Arial';ctx.fillStyle='#172c40';
  ctx.fillText('Sächsische Bau GmbH',PAGE_WIDTH/2,1610);ctx.restore();
 }
}
export async function exportA4Canvases(pages:HTMLCanvasElement[],title:string,fileName:string,photoReport?:{projectName:string;hasCover:boolean}){
 const doc=await PDFDocument.create();
 for(const [index,canvas] of pages.entries()){
  const original=originals.get(canvas);
  if(original){const [page]=await doc.copyPages(original.doc,[original.index]);doc.addPage(page);continue}
  const ctx=recordedContext(canvas);
  const number=index+1;
  if(photoReport){
   const subtitle=photoReport.projectName&&(!photoReport.hasCover||index>0)?'BV: '+photoReport.projectName:undefined;
   if(photoReport.hasCover&&index===0)await printCoverLogo(ctx);
   else await printHeader(ctx,title,number,0,undefined,{hideDate:true,subtitle});
   printFooter(ctx,number,pages.length);
  }else{
   await printHeader(ctx,title,number,pages.length);
   printFooter(ctx);
  }
  await appendVectorPage(doc,canvas);
 }
 downloadBlob(new Blob([new Uint8Array(await doc.save())],{type:'application/pdf'}),fileName);
}
export function drawContained(ctx:CanvasRenderingContext2D,image:CanvasImageSource,width:number,height:number,top=190,bottom=1640){const availableWidth=PAGE_WIDTH-2*LEFT,availableHeight=bottom-top;const scale=Math.min(availableWidth/width,availableHeight/height);const w=width*scale,h=height*scale;ctx.drawImage(image,(PAGE_WIDTH-w)/2,top+(availableHeight-h)/2,w,h)}
