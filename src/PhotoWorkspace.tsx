import {assignPhotoScope,photoBuildingIds,photoPartIds} from './photoLinks';
import AreaHeading from './AreaHeading';
import GuardedDialog from './GuardedDialog';
import {confirmDialog,notify,requestText} from './dialogs';
import {EditorTools,ExportMenu} from './EditorTools';
import React,{useEffect,useRef,useState} from 'react';
import {Camera,ImagePlus,Pencil,Trash2,X,Save,Undo2,Redo2,Download} from 'lucide-react';
import {db,uid,type Photo,type Part,type Category,type Building} from './db';
import {downloadBlob,imageFromBlob} from './pdfExport';
import {createPhotoPdf} from './photoPdf';
type Props={initialPhoto?:Photo;projectName?:string;projectId:string;parts:Part[];categories:Category[];photos:Photo[];buildings?:Building[];onRefresh:()=>Promise<void>;initialPartId:string};
function PhotoEditor({photo,onClose,onSaved}:{photo:Photo;onClose:()=>void;onSaved:(annotation:Blob)=>Promise<void>}){
 const [saving,setSaving]=useState(false);
 const [fill,setFill]=useState(false),[opacity,setOpacity]=useState(.3);const canvas=useRef<HTMLCanvasElement>(null),[url,setUrl]=useState(''),[drawing,setDrawing]=useState(false),[strokes,setStrokes]=useState<{x:number;y:number}[][]>([]),[color,setColor]=useState('#1768ae'),[strokeWidth,setStrokeWidth]=useState(4),[editTool,setEditTool]=useState<'pen'|'line'|'rectangle'|'circle'|'arrow'|'text'>('pen');const anchor=useRef<{x:number;y:number}|null>(null);const undoStack=useRef<ImageData[]>([]),redoStack=useRef<ImageData[]>([]);const [,forceHistory]=useState(0);const remember=()=>{const c=canvas.current,ctx=c?.getContext('2d');if(!c||!ctx||!c.width||!c.height)return;undoStack.current.push(ctx.getImageData(0,0,c.width,c.height));if(undoStack.current.length>30)undoStack.current.shift();redoStack.current=[];forceHistory(x=>x+1)};
 useEffect(()=>{const u=URL.createObjectURL(photo.original);setUrl(u);return()=>URL.revokeObjectURL(u)},[photo]);
 useEffect(()=>{const c=canvas.current;if(!c||!url)return;const img=new Image();img.onload=()=>{c.width=img.naturalWidth;c.height=img.naturalHeight;const ctx=c.getContext('2d')!;undoStack.current=[];redoStack.current=[];forceHistory(x=>x+1);ctx.clearRect(0,0,c.width,c.height);if(photo.annotation){const au=URL.createObjectURL(photo.annotation);const overlay=new Image();overlay.onload=()=>{ctx.drawImage(overlay,0,0,c.width,c.height);URL.revokeObjectURL(au)};overlay.src=au}};img.src=url},[url,photo.annotation]);
 const location=(e:React.PointerEvent<HTMLCanvasElement>)=>{const r=e.currentTarget.getBoundingClientRect();return{x:(e.clientX-r.left)/r.width*e.currentTarget.width,y:(e.clientY-r.top)/r.height*e.currentTarget.height}};
 const down=async(e:React.PointerEvent<HTMLCanvasElement>)=>{if(e.pointerType==='touch'&&!e.isPrimary)return;e.currentTarget.setPointerCapture(e.pointerId);if(editTool!=='text')remember();setDrawing(true);anchor.current=location(e);if(editTool==='text'){
  const target=e.currentTarget, point=anchor.current;
  setDrawing(false);anchor.current=null;
  const value=await requestText('Textmarkierung hinzufügen','Beschriftung');
  if(value&&target.isConnected){remember();const ctx=target.getContext('2d')!;ctx.fillStyle=color;ctx.font=`bold ${Math.max(18,target.width/45)}px Arial`;ctx.fillText(value,point.x,point.y)}
  return;
 }const startPoint=location(e);setStrokes(old=>[...old,[startPoint]])};
 const move=(e:React.PointerEvent<HTMLCanvasElement>)=>{if(!drawing||editTool!=='pen')return;const p=location(e);const ctx=e.currentTarget.getContext('2d')!;const last=strokes.at(-1)?.at(-1)||p;ctx.strokeStyle=color;ctx.lineWidth=strokeWidth*Math.max(1,e.currentTarget.width/1000);ctx.lineCap='round';ctx.beginPath();ctx.moveTo(last.x,last.y);ctx.lineTo(p.x,p.y);ctx.stroke();setStrokes(old=>old.map((s,i)=>i===old.length-1?[...s,p]:s))};
 const finish=(e:React.PointerEvent<HTMLCanvasElement>)=>{if(drawing&&anchor.current&&editTool!=='pen'&&editTool!=='text'){const a=anchor.current,b=location(e),ctx=e.currentTarget.getContext('2d')!;ctx.strokeStyle=color;ctx.lineWidth=strokeWidth*Math.max(1,e.currentTarget.width/1000);ctx.lineCap='round';ctx.beginPath();if(editTool==='circle'){ctx.arc((a.x+b.x)/2,(a.y+b.y)/2,Math.hypot(b.x-a.x,b.y-a.y)/2,0,Math.PI*2);if(fill){ctx.save();ctx.fillStyle=color;ctx.globalAlpha=opacity;ctx.fill();ctx.restore()}ctx.stroke()}else if(editTool==='rectangle'){if(fill){ctx.save();ctx.fillStyle=color;ctx.globalAlpha=opacity;ctx.fillRect(a.x,a.y,b.x-a.x,b.y-a.y);ctx.restore()}ctx.strokeRect(a.x,a.y,b.x-a.x,b.y-a.y)}else{ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);if(editTool==='arrow'){const ang=Math.atan2(b.y-a.y,b.x-a.x),size=Math.max(15,e.currentTarget.width/55);ctx.moveTo(b.x-Math.cos(ang-.5)*size,b.y-Math.sin(ang-.5)*size);ctx.lineTo(b.x,b.y);ctx.lineTo(b.x-Math.cos(ang+.5)*size,b.y-Math.sin(ang+.5)*size)}ctx.stroke()}}setDrawing(false);anchor.current=null};
 const save=async()=>{
  const c=canvas.current;if(!c||saving)return;
  setSaving(true);
  try{
   const blob=await new Promise<Blob|null>(resolve=>c.toBlob(resolve,'image/png'));
   if(!blob)throw Error('Das Foto konnte nicht vorbereitet werden.');
   await db.photos.update(photo.id,{annotation:blob});await onSaved(blob);onClose();
  }catch(error){notify(String(error),'error')}
  finally{setSaving(false)}
 };
 const exportPhoto=async()=>{
  try{
   const overlay=canvas.current;
   if(!overlay)return;
   const img=await imageFromBlob(photo.original);
   const output=document.createElement('canvas');
   output.width=img.naturalWidth;output.height=img.naturalHeight;
   const ctx=output.getContext('2d')!;
   ctx.drawImage(img,0,0);ctx.drawImage(overlay,0,0,output.width,output.height);
   const blob=await new Promise<Blob|null>(resolve=>output.toBlob(resolve,'image/png'));
   if(blob)downloadBlob(blob,photo.name.replace(/\.[^.]+$/,'')+'_mit_Anmerkungen.png');
  }catch(error){notify('Fotoexport fehlgeschlagen: '+String(error),'error')}
 };
 const restore=(source:React.MutableRefObject<ImageData[]>,target:React.MutableRefObject<ImageData[]>)=>{const c=canvas.current,ctx=c?.getContext('2d');if(!c||!ctx||!source.current.length)return;target.current.push(ctx.getImageData(0,0,c.width,c.height));const frame=source.current.pop()!;ctx.putImageData(frame,0,0);forceHistory(x=>x+1)};
 const undo=()=>restore(undoStack,redoStack);
 const redo=()=>restore(redoStack,undoStack);
 return <GuardedDialog dirty={undoStack.current.length>0} onDiscard={onClose} disabled={saving} className="photo-editor" backdrop={false}>{requestClose=><><div className="photo-editor-bar"><strong>Anmerkungen zum Foto</strong><div><EditorTools tools={['pen','line','rectangle','circle','arrow','text']} value={editTool} onChange={setEditTool}/><label><input type="checkbox" checked={fill} onChange={e=>setFill(e.target.checked)}/> Fläche füllen</label><label>Deckkraft<input type="range" min="0.1" max="1" step="0.1" value={opacity} onChange={e=>setOpacity(Number(e.target.value))}/></label><label className="drawing-setting">Farbe <input aria-label="Stiftfarbe" type="color" value={color} onChange={e=>setColor(e.target.value)}/></label><label className="drawing-setting">Strichstärke <input aria-label="Strichstärke Fotoeditor" type="range" min="1" max="16" value={strokeWidth} onChange={e=>setStrokeWidth(Number(e.target.value))}/><output>{strokeWidth} px</output></label><button type="button" onClick={undo} disabled={!undoStack.current.length} title="Rückgängig" aria-label="Rückgängig"><Undo2 size={19}/></button><button type="button" onClick={redo} disabled={!redoStack.current.length} title="Wiederholen" aria-label="Wiederholen"><Redo2 size={19}/></button><ExportMenu items={[{label:'Foto mit Anmerkungen als PNG herunterladen',action:()=>void exportPhoto()}]}/><button className="primary" disabled={saving} onClick={save}><Save size={17}/> Speichern</button><button type="button" aria-label="Schließen" onClick={requestClose}><X size={20}/></button></div></div><div className="photo-editor-stage"><div className="photo-editor-image"><img src={url||undefined} alt={photo.name}/><canvas ref={canvas} onPointerDown={down} onPointerMove={move} onPointerUp={finish} onPointerCancel={()=>{setDrawing(false);anchor.current=null}}/></div></div><button type="button" className="photo-editor-note" onClick={()=>notify('Zeichnen mit Finger, Maus oder Apple Pencil. Anmerkungen werden getrennt vom Original gespeichert.')}>Hilfe zum Fotoeditor</button></>}</GuardedDialog>
}
export default function PhotoWorkspace({projectId,projectName,parts,categories,photos,buildings=[],onRefresh,initialPartId,initialPhoto}:Props){
 const [filter,setFilter]=useState(initialPartId),[selected,setSelected]=useState<Photo|null>(initialPhoto??null),[editing,setEditing]=useState(false),[search,setSearch]=useState(''),[categoryFilter,setCategoryFilter]=useState(''),[dateFrom,setDateFrom]=useState(''),[dateTo,setDateTo]=useState(''),[sort,setSort]=useState('newest'),[annotatedOnly,setAnnotatedOnly]=useState(false),[checked,setChecked]=useState<string[]>([]),[busy,setBusy]=useState(false);
 useEffect(()=>{if(initialPartId)setFilter(initialPartId)},[initialPartId]);
 const [buildingFilter,setBuildingFilter]=useState('');
 const [reportTitle,setReportTitle]=useState<string|null>(null);
 const nameOrder=(a:{name:string},b:{name:string})=>a.name.localeCompare(b.name,'de',{numeric:true,sensitivity:'base'});
 const sortedBuildings=[...buildings].sort(nameOrder);
 const sortedParts=[...parts].sort(nameOrder);
 const buildingNames=(photo:Photo)=>sortedBuildings.filter(building=>photoBuildingIds(photo,parts).includes(building.id)).map(building=>building.name);
 const partNames=(photo:Photo)=>sortedParts.filter(part=>photoPartIds(photo).includes(part.id)).map(part=>part.name);
 const selectedBuildings=selected?photoBuildingIds(selected,parts):[];
 const selectedParts=selected?photoPartIds(selected):[];
 const legacyParts=sortedParts.filter(part=>selectedParts.includes(part.id)&&!buildings.some(building=>building.id===part.buildingId));
 const hasScope=(photo:Photo)=>buildings.some(building=>photoBuildingIds(photo,parts).includes(building.id))||parts.some(part=>photoPartIds(photo).includes(part.id));
 const toggle=(ids:string[],id:string)=>ids.includes(id)?ids.filter(item=>item!==id):[...ids,id];
 const [pending,setPending]=useState<Photo[]>([]),[isNew,setIsNew]=useState(false);
 const advance=()=>{setSelected(pending[0]||null);setIsNew(pending.length>0);setPending(pending.slice(1));};
 const closeDetails=()=>{if(isNew)advance();else setSelected(null)};
 const add=async(files:FileList|null)=>{if(!files)return;const items:Photo[]=Array.from(files).filter(f=>f.type.startsWith('image/')).map(f=>({id:uid(),projectId,partId:'',buildingId:'',name:f.name,description:'',categoryId:'',location:'',captured:new Date(f.lastModified||Date.now()).toISOString().slice(0,10),created:Date.now(),original:f}));if(items.length){setSelected(items[0]);setPending(items.slice(1));setIsNew(true)}};
 const update=async(ph:Photo)=>{
  if(!hasScope(ph)&&!ph.location?.trim()&&!ph.description.trim()){
   notify('Bitte mindestens Ort oder Beschreibung eintragen, wenn das Foto keine Zuordnung hat.','error');return;
  }
  try{
   const partIds=photoPartIds(ph).filter(id=>parts.some(part=>part.id===id));
   const buildingIds=photoBuildingIds(ph,parts).filter(id=>buildings.some(building=>building.id===id));
   const categoryId=parts.find(part=>part.id===partIds[0])?.categoryId||ph.categoryId;
   await db.photos.put({...assignPhotoScope(ph,buildingIds,partIds),categoryId});
   await onRefresh();if(isNew)advance();else setSelected(null);
  }catch(error){notify(String(error),'error')}
 };
 const remove=async(ph:Photo)=>{if(!(await confirmDialog(`Foto „${ph.name}“ endgültig löschen?`)))return;await db.photos.delete(ph.id);setSelected(null);await onRefresh()};
 const shown=photos.filter(ph=>(!buildingFilter||photoBuildingIds(ph,parts).includes(buildingFilter))&&(!filter||photoPartIds(ph).includes(filter))&&(!categoryFilter||(ph.categoryId===categoryFilter||parts.some(part=>photoPartIds(ph).includes(part.id)&&part.categoryId===categoryFilter)))&&(!dateFrom||ph.captured>=dateFrom)&&(!dateTo||ph.captured<=dateTo)&&(!annotatedOnly||!!ph.annotation)&&(ph.name+' '+ph.description).toLowerCase().includes(search.toLowerCase())).sort((a,b)=>sort==='building'?buildingNames(a).join(', ').localeCompare(buildingNames(b).join(', '),'de')||a.name.localeCompare(b.name,'de'):sort==='part'?partNames(a).join(', ').localeCompare(partNames(b).join(', '),'de')||a.name.localeCompare(b.name,'de'):sort==='oldest'?a.captured.localeCompare(b.captured):sort==='name'?a.name.localeCompare(b.name,'de'):b.captured.localeCompare(a.captured));
 const download=(ph:Photo)=>downloadBlob(ph.original,ph.name||'Foto');
 const selectedPhotos=shown.filter(ph=>checked.includes(ph.id));
 const report=async(title:string)=>{
  setReportTitle(null);
  setBusy(true);
  const photosToExport=selectedPhotos.length?selectedPhotos:shown;
  const scope=new Set<string>();
  if(buildingFilter||sort==='building')photosToExport.forEach(photo=>buildingNames(photo).forEach(name=>scope.add('Bauwerk: '+name)));
  if(filter||sort==='part')photosToExport.forEach(photo=>partNames(photo).forEach(name=>scope.add('Bauteil: '+name)));
  try{const count=await createPhotoPdf(photosToExport,parts,buildings,{title,projectName:projectName||'',scope:[...scope]});notify(`${count} Fotos als PDF-Fotobericht gespeichert.`)}catch(e){notify(String(e),'error')}finally{setBusy(false)}};
 const batch=async(kind:'part'|'category'|'delete',value='')=>{
  if(!checked.length)return;
  if(kind==='delete'&&!(await confirmDialog(`${checked.length} Fotos endgültig löschen?`)))return;
  setBusy(true);
  try{
   await db.transaction('rw',db.photos,async()=>{
    for(const id of checked){
     if(kind==='delete'){await db.photos.delete(id);continue}
     if(kind==='category'){await db.photos.update(id,{categoryId:value});continue}
     const photo=await db.photos.get(id);
     if(!photo)continue;
     const part=parts.find(item=>item.id===value);
     const buildingsToKeep=photoBuildingIds(photo,parts);
     const buildingIds=part?.buildingId?[...new Set([...buildingsToKeep,part.buildingId])]:buildingsToKeep;
     const assigned=assignPhotoScope(photo,buildingIds,part?[part.id]:[]);
     if(!hasScope(assigned)&&!assigned.location?.trim()&&!assigned.description.trim()){
      throw Error('Für Fotos ohne Zuordnung ist ein Ort oder eine Beschreibung erforderlich.');
     }
     await db.photos.put({...assigned,categoryId:part?.categoryId||photo.categoryId});
    }
   });
   setChecked([]);await onRefresh();notify('Stapelbearbeitung abgeschlossen.');
  }catch(error){notify(String(error),'error')}
  finally{setBusy(false)}
 };
 const resetFilters=()=>{setFilter('');setBuildingFilter('');setSearch('');setCategoryFilter('');setDateFrom('');setDateTo('');setSort('newest');setAnnotatedOnly(false)};
 return <section className="section photo-workspace"><div className="photo-head"><div><AreaHeading area="Fotodokumentation"/><p>Fotos erfassen und Bauwerken oder Bauteilen zuordnen.</p></div><label className="primary photo-upload"><ImagePlus size={17}/> Fotos hinzufügen<input hidden type="file" accept="image/*" multiple onChange={e=>{add(e.target.files);e.target.value=''}}/></label></div><div className="photo-filters"><select aria-label="Bauwerksfilter" value={buildingFilter} onChange={e=>{setBuildingFilter(e.target.value);setFilter('')}}><option value="">Alle Bauwerke</option>{sortedBuildings.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select><select aria-label="Bauteilfilter" value={filter} onChange={e=>setFilter(e.target.value)}><option value="">Alle Fotos / ohne Bauteil</option>{sortedParts.filter(p=>!buildingFilter||p.buildingId===buildingFilter).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><input aria-label="Fotos suchen" placeholder="Fotos suchen …" value={search} onChange={e=>setSearch(e.target.value)}/><label className="photo-camera"><Camera size={17}/> Kamera<input hidden type="file" accept="image/*" capture="environment" onChange={e=>{add(e.target.files);e.target.value=''}}/></label></div><div className="photo-advanced-filters"><label>Kategorie<select aria-label="Fotokategorie filtern" value={categoryFilter} onChange={e=>setCategoryFilter(e.target.value)}><option value="">Alle Kategorien</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Von<input aria-label="Aufnahmedatum von" type="date" value={dateFrom} onChange={e=>setDateFrom(e.target.value)}/></label><label>Bis<input aria-label="Aufnahmedatum bis" type="date" min={dateFrom||undefined} value={dateTo} onChange={e=>setDateTo(e.target.value)}/></label><label>Sortierung<select aria-label="Fotos sortieren" value={sort} onChange={e=>setSort(e.target.value)}><option value="newest">Neueste zuerst</option><option value="oldest">Älteste zuerst</option><option value="name">Name A–Z</option><option value="building">Nach Bauwerk</option><option value="part">Nach Bauteil</option></select></label><label className="photo-check"><input type="checkbox" checked={annotatedOnly} onChange={e=>setAnnotatedOnly(e.target.checked)}/> Nur Fotos mit Anmerkungen</label><button type="button" onClick={resetFilters}>Filter zurücksetzen</button></div><div className="photo-batch"><button type="button" onClick={()=>setChecked(shown.map(p=>p.id))}>Sichtbare auswählen</button><button type="button" onClick={()=>setChecked([])}>Auswahl aufheben</button><strong>{checked.length} ausgewählt</strong><button disabled={busy||!shown.length} onClick={()=>setReportTitle('Fotodokumentation')}><Download size={16}/> PDF-Fotobericht (2 je Seite)</button>{checked.length>0&&<><select aria-label="Ausgewählte Fotos Bauteil zuweisen" value="" onChange={e=>{void batch('part',e.target.value)}}><option value="">Bauteil zuweisen …</option><option value="__none__">Ohne Bauteil</option>{sortedParts.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><select aria-label="Ausgewählte Fotos Kategorie zuweisen" value="" onChange={e=>{void batch('category',e.target.value)}}><option value="">Kategorie zuweisen …</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select><button disabled={busy} className="danger" onClick={()=>batch('delete')}>Ausgewählte löschen</button></>}</div><p className="photo-count">{shown.length} von {photos.length} Fotos</p><div className="photo-grid">{shown.map(ph=><div className="photo-selectable" key={ph.id}><label className="photo-select"><input type="checkbox" checked={checked.includes(ph.id)} onChange={e=>setChecked(old=>e.target.checked?[...old,ph.id]:old.filter(id=>id!==ph.id))}/> Auswählen</label><PhotoTile photo={ph} onClick={()=>{setIsNew(false);setSelected(ph)}}/></div>)}</div>{shown.length===0&&<div className="photo-empty"><ImagePlus size={36}/><p>Noch keine Fotos in dieser Auswahl.</p></div>}{reportTitle!==null&&<GuardedDialog value={reportTitle} onDiscard={()=>setReportTitle(null)}>{requestClose=><form className="modal small" role="dialog" aria-modal="true" aria-label="PDF-Fotobericht" onSubmit={e=>{e.preventDefault();if(reportTitle.trim())void report(reportTitle.trim())}}>
 <h2>PDF-Fotobericht</h2><label>Berichtstitel<input autoFocus required maxLength={120} value={reportTitle} onChange={e=>setReportTitle(e.target.value)}/></label>
 <div className="modal-actions"><button type="button" onClick={requestClose}>Abbrechen</button><button className="primary">PDF herunterladen</button></div>
 </form>}</GuardedDialog>}{selected&&<GuardedDialog key={selected.id} value={selected ? {...selected,annotation:undefined}:null} onDiscard={closeDetails}>{requestClose=><div className="modal photo-detail-modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><h2>Fotodetails</h2><button className="modal-close-x" aria-label="Schließen" onClick={requestClose}><X size={24}/></button></div><PhotoPreview photo={selected}/><label>Dateiname<input value={selected.name} onChange={e=>setSelected({...selected,name:e.target.value})}/></label><label>Aufnahmedatum<input type="date" value={selected.captured} onChange={e=>setSelected({...selected,captured:e.target.value})}/></label><div className="photo-assignment">
  <fieldset><legend>Bauwerke</legend>
   {sortedBuildings.map(building=><label key={building.id}>
    <input type="checkbox" checked={selectedBuildings.includes(building.id)} onChange={()=>{
     const buildingIds=toggle(selectedBuildings,building.id);
     const partIds=selectedParts.filter(id=>!parts.some(part=>part.id===id&&part.buildingId===building.id&&!buildingIds.includes(building.id)));
     setSelected(assignPhotoScope(selected,buildingIds,partIds));
    }}/>{building.name}
   </label>)}
   {!sortedBuildings.length&&<p>Keine Bauwerke vorhanden.</p>}
  </fieldset>
  <fieldset><legend>Bauteile</legend>
   {sortedBuildings.filter(building=>selectedBuildings.includes(building.id)).map(building=>{
    const grouped=sortedParts.filter(part=>part.buildingId===building.id);
    return <div key={building.id}><strong>{building.name}</strong>
     {grouped.map(part=><label key={part.id}><input type="checkbox" checked={selectedParts.includes(part.id)}
      onChange={()=>setSelected(assignPhotoScope(selected,selectedBuildings,toggle(selectedParts,part.id)))}/>{part.name}</label>)}
     {!grouped.length&&<p>Keine Bauteile zugeordnet.</p>}
    </div>;
   })}
   {!!legacyParts.length&&<div><strong>Ohne Bauwerk</strong>{legacyParts.map(part=><label key={part.id}>
    <input type="checkbox" checked onChange={()=>setSelected(assignPhotoScope(selected,selectedBuildings,toggle(selectedParts,part.id)))}/>{part.name}
   </label>)}</div>}
   {!selectedBuildings.length&&!legacyParts.length&&<p>Wähle ein Bauwerk, um dessen Bauteile anzuzeigen.</p>}
  </fieldset>
 </div>
 {!hasScope(selected)&&<p className="photo-scope-hint">Ohne Zuordnung ist ein Ort oder eine Beschreibung erforderlich.</p>}
 <label>Ort<input value={selected.location||''} onChange={event=>setSelected({...selected,location:event.target.value})}/></label>
 <label>Lage<input value={selected.position||''} onChange={event=>setSelected({...selected,position:event.target.value})}/></label>
 <label>Beschreibung<textarea value={selected.description} onChange={e=>setSelected({...selected,description:e.target.value})}/></label><div className="modal-actions">{!isNew&&<><button className="danger" onClick={()=>remove(selected)}><Trash2 size={16}/> Löschen</button><button onClick={()=>download(selected)}><Download size={16}/> Original</button><button onClick={()=>setEditing(true)}><Pencil size={16}/> Anmerkungen</button></>}<button className="primary" onClick={()=>update(selected)}>Speichern</button></div></div>}</GuardedDialog>}{selected&&editing&&<PhotoEditor photo={selected} onClose={()=>setEditing(false)} onSaved={async annotation=>{setSelected(current=>current?{...current,annotation}:current);await onRefresh()}}/>}</section>
}
function PhotoTile({photo,onClick}:{photo:Photo;onClick:()=>void}){const[url,setUrl]=useState('');useEffect(()=>{const u=URL.createObjectURL(photo.original);setUrl(u);return()=>URL.revokeObjectURL(u)},[photo.original]);return <button className="photo-tile" onClick={onClick}><img src={url||undefined} alt={photo.name} loading="lazy"/><span>{photo.name}</span>{photo.annotation&&<small>Mit Anmerkungen</small>}</button>}
function PhotoPreview({photo}:{photo:Photo}){const[url,setUrl]=useState(''),[overlay,setOverlay]=useState('');useEffect(()=>{const u=URL.createObjectURL(photo.original);setUrl(u);const o=photo.annotation?URL.createObjectURL(photo.annotation):'';setOverlay(o);return()=>{URL.revokeObjectURL(u);if(o)URL.revokeObjectURL(o)}},[photo]);return <div className="photo-preview"><img src={url||undefined} alt={photo.name}/>{overlay&&<img className="photo-overlay" src={overlay} alt="Fotoanmerkungen"/>}</div>}
