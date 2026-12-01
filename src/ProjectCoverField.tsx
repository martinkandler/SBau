import {useEffect,useRef,useState} from 'react';
import {showError} from './dialogs';
import {prepareCover,useCoverUrl} from './projectCover';

export default function ProjectCoverField({image,onChange,onBusy}:{image?:Blob;onChange:(image?:Blob)=>void;onBusy:(busy:boolean)=>void}){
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
  {url&&<img src={url} alt="Vorschau des Titelbilds"/>}
  <label>Bild auswählen<input type="file" accept="image/*" disabled={busy} onChange={event=>{
   const file=event.target.files?.[0];event.target.value='';
   if(file)void choose(file);
  }}/></label>
  {busy&&<p role="status">Titelbild wird verarbeitet …</p>}
  {url&&<button type="button" disabled={busy} onClick={()=>onChange(undefined)}>Titelbild entfernen</button>}
 </fieldset>;
}
