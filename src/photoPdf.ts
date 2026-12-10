import type {Photo,Part,Building} from './db';
import {photoBuildingIds,photoPartIds} from './photoLinks';
import {imageFromBlob} from './pdfExport';
import {newA4Page,exportA4Canvases,PAGE_WIDTH} from './printLayout';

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
function dateDE(value:string){
 const iso=/^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/.exec(value);
 return iso?`${iso[3]}.${iso[2]}.${iso[1]}`:value;
}
function caption(photo:Photo,parts:Part[],buildings:Building[]){
 const list=(items:{id:string;name:string}[],ids:string[])=>items.filter(item=>ids.includes(item.id))
  .map(item=>item.name).sort((a,b)=>a.localeCompare(b,'de',{numeric:true})).join(', ');
 return [dateDE(photo.captured),list(buildings,photoBuildingIds(photo,parts)),list(parts,photoPartIds(photo)),
  photo.location?.trim(),photo.position?.trim()].filter(Boolean).join(' · ');
}

export async function createPhotoPdf(photos:Photo[],parts:Part[],buildings:Building[]=[],cover?:{title:string;projectName:string;scope:string[]}){
 if(!photos.length)throw Error('Keine Fotos ausgewählt');
 const pages:HTMLCanvasElement[]=[];
 const title=cover?.title||'Fotodokumentation';
 if(cover){
  const {canvas,ctx}=newA4Page();
  ctx.textAlign='center';ctx.fillStyle='#172c40';ctx.font='48px Arial';
  const centered=(text:string,y:number,size:number)=>{
   ctx.font=`${size}px Arial`;
   const lines=wrapLines(ctx,text,1040);
   lines.forEach((line,index)=>ctx.fillText(line,PAGE_WIDTH/2,y+index*size*1.25,1040));
   return y+lines.length*size*1.25;
  };
  const titleEnd=centered(title,430,48);
  ctx.fillStyle='#53677c';
  const projectEnd=centered(cover.projectName,titleEnd+56,28);
  centered(cover.scope.join(' · '),projectEnd+34,24);
  pages.push(canvas);
 }
 const top=190,left=64,width=1112,imageHeight=530,lineHeight=25;
 let page=newA4Page(),slot=0;
 const flush=()=>{pages.push(page.canvas);page=newA4Page();slot=0};
 for(const photo of photos){
  page.ctx.font='20px Arial';
  const lines=wrapLines(page.ctx,caption(photo,parts,buildings),width);
  const single=lines.length>6;
  if(single&&slot)flush();
  const y=top+slot*730,ctx=page.ctx;
  ctx.fillStyle='#f0f3f8';ctx.fillRect(left,y,width,imageHeight);
  const img=await imageFromBlob(photo.original);
  const scale=Math.min(width/img.naturalWidth,imageHeight/img.naturalHeight);
  const w=img.naturalWidth*scale,h=img.naturalHeight*scale,x=left+(width-w)/2,imageY=y+(imageHeight-h)/2;
  ctx.drawImage(img,x,imageY,w,h);
  if(photo.annotation)ctx.drawImage(await imageFromBlob(photo.annotation),x,imageY,w,h);
  let captionY=y+imageHeight+30;
  for(const line of lines){
   if(captionY>1650){flush();captionY=top}
   page.ctx.font='20px Arial';page.ctx.fillStyle='#53677c';page.ctx.fillText(line,left,captionY);
   captionY+=lineHeight;
  }
  slot++;
  if(single||slot===2)flush();
 }
 if(slot)pages.push(page.canvas);
 await exportA4Canvases(pages,'Fotodokumentation','sbau.akte_Fotodokumentation.pdf',{projectName:cover?.projectName||'',hasCover:!!cover});
 return photos.length;
}
