import {useEffect,useRef,useState} from 'react';
import {getDocument,type PDFDocumentLoadingTask,type PDFDocumentProxy,type RenderTask} from 'pdfjs-dist';

function PdfPreview({url,name}:{url:string;name:string}){
 const canvas=useRef<HTMLCanvasElement>(null);
 const [document,setDocument]=useState<PDFDocumentProxy>();
 const [page,setPage]=useState(1);
 const [ready,setReady]=useState(false);
 const [error,setError]=useState(false);
 useEffect(()=>{
  let active=true;
  const task:PDFDocumentLoadingTask=getDocument({url});
  void task.promise.then(value=>{if(active)setDocument(value)},()=>{if(active)setError(true)});
  return()=>{active=false;void task.destroy().catch(()=>{})};
 },[url]);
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

export default function DocumentMedia({url,mime,name}:{url:string;mime:string;name:string}){
 return <div className={'doc-preview'+(mime==='application/pdf'?' doc-preview-pdf':'')}>
  {url&&(mime==='application/pdf'?<PdfPreview key={url} url={url} name={name}/>:
   mime.startsWith('image/')?<img src={url} alt={name}/>:<p>Keine integrierte Vorschau verfügbar.</p>)}
 </div>;
}
