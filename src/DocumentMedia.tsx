import {useEffect,useRef,useState} from 'react';
import {getDocument,type PDFDocumentLoadingTask,type PDFDocumentProxy,type RenderTask} from 'pdfjs-dist';

export function useDocumentUrl(blob?:Blob){
 const [resolved,setResolved]=useState<{blob:Blob;url:string}>();
 useEffect(()=>{
  if(!blob){setResolved(undefined);return}
  const url=URL.createObjectURL(blob);
  setResolved({blob,url});
  return()=>URL.revokeObjectURL(url);
 },[blob]);
 return resolved?.blob===blob?resolved?.url||'':'';
}

function PdfPreview({url,blob,name}:{url:string;blob?:Blob;name:string}){
 const canvas=useRef<HTMLCanvasElement>(null);
 const [document,setDocument]=useState<PDFDocumentProxy>();
 const [page,setPage]=useState(1);
 const [ready,setReady]=useState(false);
 const [error,setError]=useState(false);
 useEffect(()=>{
  let active=true;
  let task:PDFDocumentLoadingTask|undefined;
  void (async()=>{
   try{
    const options=blob?{data:new Uint8Array(await blob.arrayBuffer())}:{url};
    if(!active)return;
    task=getDocument(options);
    const value=await task.promise;
    if(active)setDocument(value);
   }catch{if(active)setError(true)}
  })();
  return()=>{active=false;void task?.destroy().catch(()=>{})};
 },[url,blob]);
 useEffect(()=>{
  if(!document)return;
  let active=true;
  let render:RenderTask|undefined;
  setReady(false);
  void (async()=>{
   try{
    const sheet=await document.getPage(page);
    const surface=canvas.current;
    if(!active||!surface)return;
    const context=surface.getContext('2d');
    if(!context)throw Error('Keine Zeichenfläche verfügbar.');
    const natural=sheet.getViewport({scale:1});
    const viewport=sheet.getViewport({scale:Math.min(2,1500/Math.max(natural.width,natural.height))});
    surface.width=Math.ceil(viewport.width);
    surface.height=Math.ceil(viewport.height);
    render=sheet.render({canvasContext:context,viewport});
    await render.promise;
    if(active)setReady(true);
   }catch{if(active)setError(true)}
  })();
  return()=>{active=false;render?.cancel()};
 },[document,page]);
 return <>
  {document&&document.numPages>1&&<div className="document-pdf-pages">
   <button type="button" disabled={page<=1} onClick={()=>setPage(value=>value-1)}>Zurück</button>
   <span>Seite {page} / {document.numPages}</span>
   <button type="button" disabled={page>=document.numPages} onClick={()=>setPage(value=>value+1)}>Weiter</button>
  </div>}
  {error?<p role="status">PDF-Vorschau konnte nicht geladen werden. Die Datei lässt sich separat öffnen.</p>:!ready&&<p role="status">PDF-Vorschau wird geladen …</p>}
  <canvas ref={canvas} hidden={!ready||error} aria-label={'PDF-Vorschau '+name+', Seite '+page}/>
 </>;
}

export default function DocumentMedia({url,blob,mime,name}:{url:string;blob?:Blob;mime:string;name:string}){
 const pdf=mime==='application/pdf'||/\.pdf$/i.test(name);
 return <div className={'doc-preview'+(pdf?' doc-preview-pdf':'')}>
  {url&&(pdf?<PdfPreview key={url} url={url} blob={blob} name={name}/>:
   mime.startsWith('image/')?<img src={url} alt={name}/>:<p>Keine integrierte Vorschau verfügbar.</p>)}
 </div>;
}
