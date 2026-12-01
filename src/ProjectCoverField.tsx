import {useEffect,useRef,useState} from 'react';
import {showError} from './dialogs';
import CoverPicture from './CoverPicture';
import {defaultCoverView,prepareCover,useCoverUrl,type CoverView} from './projectCover';

export default function ProjectCoverField({image,view=defaultCoverView,onChange,onViewChange,onBusy}:{image?:Blob;view?:CoverView;onChange:(image?:Blob)=>void;onViewChange:(view:CoverView)=>void;onBusy:(busy:boolean)=>void}){
 const url=useCoverUrl(image);
 const [busy,setBusy]=useState(false);
 const alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;onBusy(false)}},[onBusy]);
 const choose=async(file:File)=>{
  setBusy(true);onBusy(true);
  try{
   const cover=await prepareCover(file);
   if(alive.current)onChange(cover);
  }catch(error){if(alive.current)showError('Titelbild konnte nicht geladen werden: '+String(error))}
  finally{if(alive.current){setBusy(false);onBusy(false)}}
 };
 return <fieldset className="project-cover-field">
  <legend>Titelbild für das Dashboard</legend>
  {url&&<>
   <CoverPicture url={url} view={view} onPan={onViewChange} className="cover-preview"/>
   <p className="cover-help">Verschiebe das Foto in der Vorschau oder nutze die Regler. Der sichtbare Ausschnitt passt sich der Bildschirmgröße an.</p>
   <div className="cover-controls">
    <label>Zoom<input type="range" min="0" max="250" step="5" value={view.zoom} onChange={event=>onViewChange({...view,zoom:Number(event.target.value)})}/></label>
    <label>Horizontal<input type="range" min="0" max="100" value={view.x} onChange={event=>onViewChange({...view,x:Number(event.target.value)})}/></label>
    <label>Vertikal<input type="range" min="0" max="100" value={view.y} onChange={event=>onViewChange({...view,y:Number(event.target.value)})}/></label>
   </div>
   <div className="cover-actions">
    <button type="button" onClick={()=>onViewChange({x:50,y:50,zoom:0})}>Ganzes Bild</button>
    <button type="button" onClick={()=>onViewChange(defaultCoverView)}>Ausschnitt zurücksetzen</button>
   </div>
  </>}
  <label>Bild auswählen<input type="file" accept="image/*" disabled={busy} onChange={event=>{
   const file=event.target.files?.[0];event.target.value='';
   if(file)void choose(file);
  }}/></label>
  {busy&&<p role="status">Titelbild wird verarbeitet …</p>}
  {url&&<button type="button" disabled={busy} onClick={()=>onChange(undefined)}>Titelbild entfernen</button>}
 </fieldset>;
}
