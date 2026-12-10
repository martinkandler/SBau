export function downloadBlob(blob:Blob,name:string){const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),15000)}
export async function imageFromBlob(blob:Blob):Promise<HTMLImageElement>{const url=URL.createObjectURL(blob);try{const img=new Image();img.src=url;await img.decode();return img}finally{setTimeout(()=>URL.revokeObjectURL(url),15000)}}

export function projectExportName(filename:string,shortName?:string){
 const prefix=shortName?.trim().replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').replace(/^[. ]+|[. ]+$/g,'');
 return prefix?prefix+'_'+filename.replace(/^sbau\.akte_/i,''):filename;
}
