import type {Photo,Part,Building} from './db';
import {photoBuildingIds,photoPartIds,photoLocation} from './photoLinks';
import {imageFromBlob,projectExportName} from './pdfExport';
import {newA4Page,exportA4Canvases,PAGE_WIDTH} from './printLayout';
import {addJpeg} from './vectorPdf';

export function wrapLines(ctx:CanvasRenderingContext2D,text:string,maxWidth:number){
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

export type PhotoCover={title:string;projectName:string;scope:string[];remarks?:string;shortName?:string};

export async function photoReportPages(photos:Photo[],parts:Part[],buildings:Building[]=[],cover?:PhotoCover){
 if(!photos.length)throw Error('Keine Fotos ausgewählt');
 const pages:HTMLCanvasElement[]=[];
 const title=cover?.title||'Fotodokumentation';
 if(cover){
  const {canvas,ctx}=newA4Page();
  ctx.textAlign='center';ctx.fillStyle='#172c40';ctx.font='48px Arial';
  const titleLines=wrapLines(ctx,title,1050);
  titleLines.forEach((line,index)=>ctx.fillText(line,PAGE_WIDTH/2,360+index*58,1050));
  ctx.fillStyle='#53677c';ctx.font='28px Arial';
  wrapLines(ctx,cover.projectName,1050).forEach((line,index)=>ctx.fillText(line,PAGE_WIDTH/2,420+titleLines.length*58+index*35,1050));

  const fields=cover.scope.map(text=>{
   const separator=text.indexOf(': ');
   return separator<0?['',text]:[text.slice(0,separator),text.slice(separator+2)];
  });
  if(cover.remarks?.trim())fields.push(['Bemerkungen',cover.remarks.trim()]);
  const width=850,left=(PAGE_WIDTH-width)/2,labelWidth=205;
  ctx.textAlign='left';
  let size=23;
  const rows=()=>{
   ctx.font=`${size}px Arial`;
   return fields.map(([label,value])=>({label,lines:value.split(/\n/).flatMap(line=>wrapLines(ctx,line,width-labelWidth-20))}));
  };
  let layout=rows();
  while(layout.reduce((height,row)=>height+Math.max(1,row.lines.length)*size*1.35+10,0)>475&&size>8){
   size*=.88;layout=rows();
  }
  let y=1120;
  for(const row of layout){
   const height=Math.max(1,row.lines.length)*size*1.35+10;
   ctx.fillStyle='#ecf2f7';ctx.fillRect(left,y,width,1);
   ctx.font=`bold ${size}px Arial`;ctx.fillStyle='#172c40';ctx.fillText(row.label,left+8,y+size+4,labelWidth-16);
   ctx.font=`${size}px Arial`;ctx.fillStyle='#53677c';
   row.lines.forEach((line,index)=>ctx.fillText(line,left+labelWidth,y+size+4+index*size*1.35,width-labelWidth-20));
   y+=height;
  }
  pages.push(canvas);
 }
 const top=196,left=64,width=1112,bottom=1660,between=26,captionGap=12;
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
 return pages;
}

export async function createPhotoPdf(photos:Photo[],parts:Part[],buildings:Building[]=[],cover?:PhotoCover){
 const pages=await photoReportPages(photos,parts,buildings,cover);
 const subtitle=cover?.projectName?'BV: '+cover.projectName:undefined;
 await exportA4Canvases(pages,'Fotodokumentation',projectExportName('sbau.akte_Fotodokumentation.pdf',cover?.shortName),{header:()=>({subtitle})});
 return photos.length;
}
