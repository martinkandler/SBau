import {useEffect,useState} from 'react';
import {imageFromBlob} from './pdfExport';

export function useCoverUrl(image?:Blob){
 const [current,setCurrent]=useState<{image:Blob;url:string}>();
 useEffect(()=>{
  if(!(image instanceof Blob))return;
  const url=URL.createObjectURL(image);
  setCurrent({image,url});
  return()=>URL.revokeObjectURL(url);
 },[image]);
 return current?.image===image?current?.url:undefined;
}

export async function prepareCover(file:File){
 if(!file.type.startsWith('image/'))throw Error('Bitte eine Bilddatei auswählen.');
 const image=await imageFromBlob(file);
 const scale=Math.min(1,1920/Math.max(image.naturalWidth,image.naturalHeight));
 const canvas=document.createElement('canvas');
 canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
 canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
 const context=canvas.getContext('2d',{alpha:false});
 if(!context)throw Error('Das Bild konnte nicht verarbeitet werden.');
 context.fillStyle='#fff';
 context.fillRect(0,0,canvas.width,canvas.height);
 context.drawImage(image,0,0,canvas.width,canvas.height);
 return await new Promise<Blob>((resolve,reject)=>canvas.toBlob(
  blob=>blob?resolve(blob):reject(Error('Das Titelbild konnte nicht erstellt werden.')),
  'image/jpeg',.88,
 ));
}

export type CoverView={x:number;y:number;zoom:number};
export const defaultCoverView:CoverView={x:70,y:50,zoom:100};

export function isCoverView(value:unknown):value is CoverView{
 if(!value||typeof value!=='object')return false;
 const {x,y,zoom}=value as Partial<CoverView>;
 return typeof x==='number'&&x>=0&&x<=100&&typeof y==='number'&&y>=0&&y<=100&&
  typeof zoom==='number'&&zoom>=0&&zoom<=250;
}
