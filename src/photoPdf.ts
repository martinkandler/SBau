import type {Photo,Part,Building} from './db';
import {photoBuildingIds,photoPartIds,photoLocation} from './photoLinks';
import {imageFromBlob,projectExportName} from './pdfExport';
import {newA4Page,exportA4Canvases,PAGE_WIDTH} from './printLayout';
import {addJpeg} from './vectorPdf';

function wrapLines(ctx:CanvasRenderingContext2D,text:string,maxWidth:number){
 const lines:string[]=[];
 let line='';
 for(const word of text.trim().split(/\s+/)){
  const next=line?line+' '+word:word;
  if(line&&ctx.measureText(next).width>maxWidth){lines.push(line);line=''}
  if(ctx.measureText(word).width<=maxWidth){line=line?line+' '+word:word;continue}
  for(const char of word){
   if(ctx.measureText(line+char).width>maxWidth){lines.push(line);line=''}
   line+=char;
  }
 }
 if(line)lines.push(line);
 return lines;
}
export function photoDateDE(value:string){
 const iso=/^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/.exec(value);
 return iso?`${iso[3]}.${iso[2]}.${iso[1]}`:value;
}
function caption(photo:Photo,parts:Part[],buildings:Building[]){
 const list=(items:{id:string;name:string}[],ids:string[])=>items.filter(item=>ids.includes(item.id))
  .map(item=>item.name).sort((a,b)=>a.localeCompare(b,'de',{numeric:true})).join(', ');
 return [photoDateDE(photo.captured),list(buildings,photoBuildingIds(photo,parts)),list(parts,photoPartIds(photo)),
  photoLocation(photo),photo.description?.trim()].filter(Boolean).join(' · ');
}

export async function createPhotoPdf(photos:Photo[],parts:Part[],buildings:Building[]=[],cover?:{title:string;projectName:string;scope:string[];remarks?:string;shortName?:string}){
 if(!photos.length)throw Error('Keine Fotos ausgewählt');
 const pages:HTMLCanvasElement[]=[];
 const title=cover?.title||'Fotodokumentation';
 if(cover){
  const {canvas,ctx}=newA4Page();
  ctx.textAlign='center';
  const blocks=[
   {text:title,size:48,gap:0,color:'#172c40'},
   {text:cover.projectName,size:28,gap:35,color:'#53677c'},
   ...cover.scope.map((text,index)=>({text,size:23,gap:index?8:32,color:'#53677c'})),
  ];
  if(cover.remarks?.trim()){
   blocks.push({text:'Bemerkungen',size:24,gap:24,color:'#53677c'});
   blocks.push({text:cover.remarks.trim(),size:23,gap:8,color:'#53677c'});
  }
  const coverLayout=(scale:number)=>blocks.map(block=>{
   const size=block.size*scale;
   ctx.font=`${size}px Arial`;
   return {...block,size,gap:block.gap*scale,lines:block.text.split(/\n/).flatMap(paragraph=>wrapLines(ctx,paragraph,1040))};
  });
  const start=297;
  let scale=1,layout=coverLayout(scale);
  while(layout.reduce((height,block)=>height+block.gap+block.lines.length*block.size*1.25,0)>1380-start){
   scale*=.85;layout=coverLayout(scale);
  }
  let y=start;
  for(const block of layout){
   y+=block.gap;
   ctx.font=`${block.size}px Arial`;ctx.fillStyle=block.color;
   for(const line of block.lines){
    ctx.fillText(line,PAGE_WIDTH/2,y+block.size,1040);
    y+=block.size*1.25;
   }
  }
  pages.push(canvas);
 }
 const top=182,left=64,width=1112,bottom=1660,between=26,captionGap=12;
 for(let index=0;index<photos.length;index+=2){
  const pair=photos.slice(index,index+2);
  const {canvas,ctx}=newA4Page();
  const images=await Promise.all(pair.map(photo=>imageFromBlob(photo.original)));
  let fontSize=20;
  const text=pair.map(photo=>caption(photo,parts,buildings));
  const split=()=>{ctx.font=`${fontSize}px Arial`;return text.map(value=>wrapLines(ctx,value,width))};
  let lines=split();
  const lineHeight=()=>fontSize*1.28;
  const captionHeight=()=>lines.reduce((height,row)=>height+(row.length?captionGap+row.length*lineHeight():0),0);
  const available=bottom-top-between*(pair.length-1);
  while(captionHeight()>available*.45&&fontSize>1){
   fontSize*=.85;lines=split();
  }
  const imageBudget=available-captionHeight();
  const natural=images.map(img=>width*img.naturalHeight/img.naturalWidth);
  // Fill the page as far as the aspect ratios allow, with both images scaled proportionally.
  const scale=Math.min(1,imageBudget/natural.reduce((sum,height)=>sum+height,0));
  let y=top;
  for(const [offset,img] of images.entries()){
   const photo=pair[offset],h=natural[offset]*scale,w=width*scale,x=(PAGE_WIDTH-w)/2;
   const bitmap=document.createElement('canvas');
   const pixelScale=Math.min(1,1.8*w/img.naturalWidth);
   bitmap.width=Math.max(1,Math.round(img.naturalWidth*pixelScale));
   bitmap.height=Math.max(1,Math.round(img.naturalHeight*pixelScale));
   const bitmapContext=bitmap.getContext('2d',{alpha:false});
   if(!bitmapContext)throw Error('Das Foto konnte nicht vorbereitet werden.');
   bitmapContext.fillStyle='#fff';
   bitmapContext.fillRect(0,0,bitmap.width,bitmap.height);
   bitmapContext.drawImage(img,0,0,bitmap.width,bitmap.height);
   if(photo.annotation)bitmapContext.drawImage(await imageFromBlob(photo.annotation),0,0,bitmap.width,bitmap.height);
   const jpeg=await new Promise<Blob|null>(resolve=>bitmap.toBlob(resolve,'image/jpeg',.91));
   if(!jpeg)throw Error('Das Foto konnte nicht für den PDF-Bericht kodiert werden.');
   addJpeg(canvas,await jpeg.arrayBuffer(),x,y,w,h);
   y+=h;
   if(lines[offset].length){
    y+=captionGap;
    ctx.fillStyle='#53677c';ctx.font=`${fontSize}px Arial`;
    for(const line of lines[offset]){
     ctx.fillText(line,left,y+fontSize);y+=lineHeight();
    }
   }
   y+=between;
  }
  pages.push(canvas);
 }
 await exportA4Canvases(pages,'Fotodokumentation',projectExportName('sbau.akte_Fotodokumentation.pdf',cover?.shortName),{projectName:cover?.projectName||'',hasCover:!!cover});
 return photos.length;
}
