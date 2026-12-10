import GuardedDialog from './GuardedDialog';
import {useState} from 'react';
import {createPortal} from 'react-dom';
import {db,DEFAULT_BUILDING_COLOR,type Building} from './db';
import {notify} from './dialogs';

export default function BuildingEditor({building,onClose,onSaved,creating=false}:{building:Building;onClose:()=>void;onSaved:(saved:Building)=>Promise<void>;creating?:boolean}){
 const [draft,setDraft]=useState(building);
 const [saving,setSaving]=useState(false);
 const save=async()=>{
  const name=draft.name.trim(),shortName=draft.shortName.trim();
  if(!name||!shortName){notify('Bezeichnung und Kurzbezeichnung sind erforderlich.','error');return}
  setSaving(true);
  try{const saved={...draft,name,shortName};await db.buildings.put(saved);await onSaved(saved);onClose()}
  catch(error){notify('Bauwerk konnte nicht gespeichert werden: '+String(error),'error')}
  finally{setSaving(false)}
 };
 const title=creating?'Neues Bauwerk':'Bauwerk bearbeiten';
 return createPortal(<GuardedDialog value={draft} onDiscard={onClose} disabled={saving}>{requestClose=><form className="modal small" role="dialog" aria-modal="true" aria-label={title} onSubmit={event=>{event.preventDefault();void save()}}>
  <h2>{title}</h2>
  <label>Bezeichnung<input required value={draft.name} onChange={event=>setDraft({...draft,name:event.target.value})}/></label>
  <label>Kurzbezeichnung (1–5 Zeichen)<input required maxLength={5} value={draft.shortName} onChange={event=>setDraft({...draft,shortName:event.target.value})}/></label>
  <label>Farbe im Plan<input className="color-swatch" type="color" value={draft.color||DEFAULT_BUILDING_COLOR} onChange={event=>setDraft({...draft,color:event.target.value})}/></label>
  <label>Beschreibung<textarea value={draft.description} onChange={event=>setDraft({...draft,description:event.target.value})}/></label>
  <div className="modal-actions"><button type="button" disabled={saving} onClick={requestClose}>Abbrechen</button><button className="primary" disabled={saving}>Speichern</button></div>
 </form>}</GuardedDialog>,document.body);
}
