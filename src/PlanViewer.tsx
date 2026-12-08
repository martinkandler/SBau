import {groupParts} from './partGroups';
import GuardedDialog,{useConfirmDiscard} from './GuardedDialog';
import {createPortal} from 'react-dom';
import PdfPlanDetail from './PdfPlanDetail';
import BuildingEditor from './BuildingEditor';
import {showError} from './dialogs';
import {confirmDialog,notify} from './dialogs';
import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {db,uid,DEFAULT_BUILDING_COLOR,type Plan,type Part,type Category,type Building,type PlanArea} from './db';
import * as pdfjs from 'pdfjs-dist';
import {MapPin, Pentagon, Move, Undo2, ZoomIn, ZoomOut, Maximize, Maximize2, Minimize2, X, Save, Plus, Pencil, Trash2, Check, SlidersHorizontal} from 'lucide-react';
/** Wählt für eine Hintergrundfarbe die Textfarbe (weiß oder dunkel) mit dem besseren Kontrast. */
const readableOn=(hex:string)=>{const m=/^#?([0-9a-f]{6})$/i.exec(hex||'');if(!m)return '#fff';const n=parseInt(m[1],16);const f=(c:number)=>{c/=255;return c<=.03928?c/12.92:Math.pow((c+.055)/1.055,2.4)};const L=.2126*f((n>>16)&255)+.7152*f((n>>8)&255)+.0722*f(n&255);return (L+.05)*(L+.05)>.063?'#0f1b2a':'#fff'};
pdfjs.GlobalWorkerOptions.workerSrc=new URL('pdfjs-dist/build/pdf.worker.min.mjs',import.meta.url).toString();
export type PlanViewport = {
 view:{scale:number;tx:number;ty:number};page:number;showPins:boolean;showAreas:boolean;
 transparentPins:boolean;transparentAreas:boolean;categoryFilter:string;revision:string;showMarkTools:boolean;showViewTools:boolean;
};
type Props={toolbarHost?:HTMLElement|null;initialViewport?:PlanViewport;rememberViewport?:(viewport:PlanViewport)=>void;onPartFocused?:()=>void;plan:Plan;parts:Part[];categories:Category[];onCreate:(x:number,y:number,page:number)=>void;onSelect:(part:Part)=>void;focusPart?:Part|null;max:boolean;onToggleMax?:()=>void;buildings?:Building[];onReload?:()=>Promise<void>};
type Pt={x:number;y:number};
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
export default function PlanViewer({toolbarHost,plan,parts,categories,onCreate,onSelect,focusPart,initialViewport,rememberViewport,onPartFocused,max,onToggleMax,buildings=[],onReload}:Props){
 const saved=initialViewport?.revision===plan.revision?initialViewport:undefined;
 const [markBuilding,setMarkBuilding]=useState('');
 const sortedBuildings=React.useMemo(()=>[...buildings].sort((a,b)=>a.name.localeCompare(b.name,'de',{numeric:true,sensitivity:'base'})),[buildings]);
 const markGroups=React.useMemo(()=>groupParts(parts,new Map(buildings.map(building=>[building.id,building]))),[parts,buildings]);
 const availableMarkParts=markGroups.find(group=>group.id===markBuilding)?.parts||[];
 const [showMarkTools,setShowMarkTools]=useState(saved?.showMarkTools??false);
 const [showViewTools,setShowViewTools]=useState(saved?.showViewTools??false);
 const [buildingDraft,setBuildingDraft]=useState<Building|null>(null);
 const openArea=(area:PlanArea)=>{
  if(area.entityType==='building'){
   const building=buildings.find(b=>b.id===area.entityId);
   if(building)setBuildingDraft(building);
  }else{
   const part=parts.find(p=>p.id===area.entityId);
   if(part)onSelect(part);
  }
 };
 const stage=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null),pointers=useRef(new Map<number,Pt>()),gesture=useRef<{distance:number;mid:Pt;scale:number;tx:number;ty:number}|null>(null),start=useRef<Pt|null>(null);
 const [size,setSize]=useState({w:1,h:1}),[viewport,setViewport]=useState({w:1,h:1}),[view,setView]=useState(()=>saved?.view||{scale:1,tx:0,ty:0}),[page,setPage]=useState(()=>saved?.page||1),[pages,setPages]=useState(1),[pdf,setPdf]=useState<pdfjs.PDFDocumentProxy|null>(null),[detailPage,setDetailPage]=useState<pdfjs.PDFPageProxy|null>(null),[markMode,setMarkMode]=useState(false),[showPins,setShowPins]=useState(()=>saved?.showPins??true),[categoryFilter,setCategoryFilter]=useState(()=>saved?.categoryFilter??''),[polygonMode,setPolygonMode]=useState(false),[polygonTarget,setPolygonTarget]=useState(''),[polygonPoints,setPolygonPoints]=useState<Pt[]>([]),[areas,setAreas]=useState<PlanArea[]>([]),[transparentPins,setTransparentPins]=useState(()=>saved?.transparentPins??false),[transparentAreas,setTransparentAreas]=useState(()=>saved?.transparentAreas??false),[showAreas,setShowAreas]=useState(()=>saved?.showAreas??true),[movePins,setMovePins]=useState(false),[markTarget,setMarkTarget]=useState('part'),[markEntity,setMarkEntity]=useState(''),[addOpen,setAddOpen]=useState(false),[creating,setCreating]=useState(false),[newName,setNewName]=useState(''),[newShort,setNewShort]=useState(''),[newBuilding,setNewBuilding]=useState(''),[newBuildingColor,setNewBuildingColor]=useState(DEFAULT_BUILDING_COLOR),[areaColor,setAreaColor]=useState('#2674c7'),[editArea,setEditArea]=useState(''),[editPoints,setEditPoints]=useState<Pt[]>([]),[dragVertex,setDragVertex]=useState(-1),[selectedPin,setSelectedPin]=useState('');
 useLayoutEffect(()=>{
  rememberViewport?.({view,page,showPins,showAreas,transparentPins,transparentAreas,categoryFilter,showMarkTools,showViewTools,revision:plan.revision});
 },[view,page,showPins,showAreas,transparentPins,transparentAreas,categoryFilter,showMarkTools,showViewTools,plan.revision,rememberViewport]);
 useEffect(()=>{db.planAreas.where('planId').equals(plan.id).toArray().then(setAreas)},[plan.id]);const savePolygon=async(points=polygonPoints)=>{if(points.length<3||!polygonTarget)return;const [entityType,entityId]=polygonTarget.split(':');await db.planAreas.put({id:uid(),markerType:'area',color:areaColor,projectId:plan.projectId,planId:plan.id,page,entityType:entityType as 'building'|'part',entityId,points});setAreas(await db.planAreas.where('planId').equals(plan.id).toArray());setPolygonPoints([]);setPolygonMode(false)};const createEntity=async()=>{const name=newName.trim(),shortName=newShort.trim();if(!name||!shortName||shortName.length>5)return;if(markTarget==='part'&&!newBuilding)return;const id=uid();if(markTarget==='building'){await db.buildings.add({id,projectId:plan.projectId,name,shortName,description:'',created:Date.now(),color:newBuildingColor})}else{await db.parts.add({id,projectId:plan.projectId,planId:'',name,shortName,categoryId:categories[0]?.id||'',description:'',x:-1,y:-1,buildingId:newBuilding,building:buildings.find(b=>b.id===newBuilding)?.name||'',updated:Date.now()})}await onReload?.();if(markTarget==='part')setMarkBuilding(newBuilding);setMarkEntity(markTarget+':'+id);setPolygonTarget(markTarget+':'+id);setCreating(false);setNewName('');setNewShort('');setNewBuildingColor(DEFAULT_BUILDING_COLOR)};
 const deleteArea=async(id:string,message='Nur diese Flächenmarkierung entfernen? Das Bauwerk/Bauteil bleibt erhalten.')=>{if(!(await confirmDialog(message,{confirmLabel:'Entfernen'})))return;await db.planAreas.delete(id);setAreas(await db.planAreas.where('planId').equals(plan.id).toArray());setEditArea('')};
 const deletePin=async(part:Part)=>{if(!(await confirmDialog('Nur diesen Pin vom Plan entfernen? Das Bauteil bleibt erhalten.',{confirmLabel:'Entfernen'})))return;await db.parts.update(part.id,{planId:'',x:-1,y:-1});await onReload?.()};
 const buildingColorFor=(target:string)=>{
  const [type,id]=target.split(':');
  return type==='building'?buildings.find(building=>building.id===id)?.color:undefined;
 };
 const markerColor=(area:PlanArea)=>buildingColorFor(area.entityType+':'+area.entityId)||area.color||DEFAULT_BUILDING_COLOR;
 const polygonColor=buildingColorFor(polygonTarget);
 const saveEdit=async()=>{if(editPoints.length<3)return;await db.planAreas.update(editArea,{points:editPoints,color:areaColor});setAreas(await db.planAreas.where('planId').equals(plan.id).toArray());setEditArea('');setEditPoints([])};
 const viewRef=useRef(view);viewRef.current=view;
 const resetMarking=()=>{setMarkMode(false);setPolygonMode(false);setPolygonPoints([]);setEditArea('');setEditPoints([]);setDragVertex(-1)};
 const originalArea=areas.find(area=>area.id===editArea);
 const markingDirty=polygonPoints.length>0||!!originalArea&&(JSON.stringify(editPoints)!==JSON.stringify(originalArea.points)||areaColor!==(originalArea.color||'#2674c7'));
 const discardMarking=useConfirmDiscard(resetMarking,false,markingDirty);
 const toggleMarkingAfterDiscard=useConfirmDiscard(()=>{resetMarking();setAddOpen(value=>!value)},false,markingDirty);
 useEffect(()=>{
  const onKey=(event:KeyboardEvent)=>{
   if(event.key!=='Escape'||event.defaultPrevented||document.querySelector('[role=alertdialog]'))return;
   if(polygonMode||editArea)void discardMarking();
   else if(markMode)resetMarking();
  };
  window.addEventListener('keydown',onKey);
  return()=>window.removeEventListener('keydown',onKey);
 });
 useLayoutEffect(()=>{if(!stage.current)return;const ro=new ResizeObserver(([entry])=>setViewport({w:entry.contentRect.width,h:entry.contentRect.height}));ro.observe(stage.current);return()=>ro.disconnect()},[]);
 useEffect(()=>{setPages(1);setSize({w:1,h:1});setPdf(null);setMarkMode(false);let active=true;let task:pdfjs.PDFDocumentLoadingTask|undefined;let url='';(async()=>{try{if(plan.mime==='application/pdf'||plan.name.toLowerCase().endsWith('.pdf')){const bytes=new Uint8Array(await plan.blob.arrayBuffer());task=pdfjs.getDocument({data:bytes});const doc=await task.promise;if(active){setPage(number=>Math.min(number,doc.numPages));setPdf(doc);setPages(doc.numPages)}}else{url=URL.createObjectURL(plan.blob);const img=new Image();img.onload=()=>{if(active){setSize({w:img.naturalWidth,h:img.naturalHeight});const c=canvas.current;if(c){c.width=img.naturalWidth;c.height=img.naturalHeight;c.getContext('2d')?.drawImage(img,0,0)}}};img.onerror=()=>showError('Bild konnte nicht geladen werden');img.src=url}}catch(e){if(active)showError('Plan konnte nicht geöffnet werden: '+String(e))}})();return()=>{active=false;if(url)URL.revokeObjectURL(url);if(task)task.destroy().catch(()=>{})}},[plan.id]);
 useEffect(()=>{
  setDetailPage(null);
  if(!pdf)return;
  let active=true;
  let render:pdfjs.RenderTask|undefined;
  void pdf.getPage(page).then(async pg=>{
   const natural=pg.getViewport({scale:1});
   const c=canvas.current;
   if(!active||!c)return;
   const scale=Math.min(1,Math.sqrt(2_000_000/(natural.width*natural.height)));
   const preview=pg.getViewport({scale});
   c.width=Math.ceil(preview.width);c.height=Math.ceil(preview.height);
   const context=c.getContext('2d');
   if(!context)throw Error('Zeichenfläche ist nicht verfügbar.');
   setSize({w:natural.width,h:natural.height});
   setDetailPage(pg);
   render=pg.render({canvasContext:context,viewport:preview});
   await render.promise;
  }).catch(error=>{if(active&&!(error instanceof pdfjs.RenderingCancelledException))showError(String(error))});
  return()=>{active=false;render?.cancel()};
 },[pdf,page]);
 const fit=Math.min(viewport.w/size.w,viewport.h/size.h);const width=size.w*fit,height=size.h*fit;
 const locate=(p:Pt,v=viewRef.current)=>({x:(p.x-viewport.w/2-v.tx)/(width*v.scale)+.5,y:(p.y-viewport.h/2-v.ty)/(height*v.scale)+.5});
 const zoomAt=(factor:number,p:Pt)=>setView(v=>{const next=clamp(v.scale*factor,.5,12),r=next/v.scale;return{scale:next,tx:p.x-viewport.w/2-(p.x-viewport.w/2-v.tx)*r,ty:p.y-viewport.h/2-(p.y-viewport.h/2-v.ty)*r}});
 const zoomAtRef=useRef(zoomAt);zoomAtRef.current=zoomAt;
 useEffect(()=>{const el=stage.current;if(!el)return;const onWheel=(e:WheelEvent)=>{e.preventDefault();const r=el.getBoundingClientRect();const factor=e.ctrlKey?Math.exp(-e.deltaY*.01):(e.deltaY<0?1.15:1/1.15);zoomAtRef.current(factor,{x:e.clientX-r.left,y:e.clientY-r.top})};el.addEventListener('wheel',onWheel,{passive:false});return()=>el.removeEventListener('wheel',onWheel)},[]);
 const pos=(e:React.PointerEvent)=>{const r=stage.current!.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};
 const down=(e:React.PointerEvent)=>{if((e.target as HTMLElement).closest('button,.plan-pin,.area-label,.area-vertex'))return;const p=pos(e);pointers.current.set(e.pointerId,p);stage.current?.setPointerCapture(e.pointerId);if(pointers.current.size===1){start.current=p;gesture.current=null}else if(pointers.current.size===2){const [a,b]=[...pointers.current.values()];gesture.current={distance:Math.hypot(a.x-b.x,a.y-b.y),mid:{x:(a.x+b.x)/2,y:(a.y+b.y)/2},...viewRef.current};start.current=null}};
 const move=(e:React.PointerEvent)=>{if(!pointers.current.has(e.pointerId))return;const p=pos(e),old=pointers.current.get(e.pointerId)!;pointers.current.set(e.pointerId,p);if(pointers.current.size===2&&gesture.current){const [a,b]=[...pointers.current.values()],g=gesture.current;const mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2},ratio=clamp(Math.hypot(a.x-b.x,a.y-b.y)/Math.max(1,g.distance),.1,20),scale=clamp(g.scale*ratio,.5,12),r=scale/g.scale;setView({scale,tx:mid.x-viewport.w/2-(g.mid.x-viewport.w/2-g.tx)*r,ty:mid.y-viewport.h/2-(g.mid.y-viewport.h/2-g.ty)*r});return}if(pointers.current.size===1&&!markMode&&!polygonMode&&!editArea)setView(v=>({...v,tx:v.tx+p.x-old.x,ty:v.ty+p.y-old.y}))};
 const up=(e:React.PointerEvent)=>{const p=pos(e),wasSingle=pointers.current.size===1,origin=start.current;pointers.current.delete(e.pointerId);
 if(e.type==='pointerup'&&wasSingle&&origin&&Math.hypot(p.x-origin.x,p.y-origin.y)<7&&!markMode&&!polygonMode&&!editArea&&showAreas){
  const q=locate(p);
  const area=areas.slice().reverse().find(a=>a.page===page&&a.markerType!=='pin'&&a.points.length>=3&&a.points.reduce((inside,a,i,pts)=>{
   const b=pts[(i+1)%pts.length];
   return (a.y>q.y)!==(b.y>q.y)&&q.x<(b.x-a.x)*(q.y-a.y)/(b.y-a.y)+a.x?!inside:inside;
  },false));
  if(area)openArea(area);
 }
 if(wasSingle&&origin&&Math.hypot(p.x-origin.x,p.y-origin.y)<7&&polygonMode&&e.detail<2){const q=locate(p);if(q.x>=0&&q.x<=1&&q.y>=0&&q.y<=1)setPolygonPoints(old=>[...old,q])}if(wasSingle&&origin&&Math.hypot(p.x-origin.x,p.y-origin.y)<7&&markMode){const q=locate(p);if(q.x>=0&&q.x<=1&&q.y>=0&&q.y<=1){if(markTarget==='part'&&!markEntity){onCreate(q.x,q.y,page)}else if(markEntity){const [kind,id]=markEntity.split(':');if(kind==='part'){void db.parts.update(id,{x:q.x,y:q.y,planId:plan.id,page}).then(()=>onReload?.())}else{void db.planAreas.put({id:uid(),projectId:plan.projectId,planId:plan.id,page,entityType:'building',entityId:id,markerType:'pin',points:[{x:q.x,y:q.y}]}).then(async()=>setAreas(await db.planAreas.where('planId').equals(plan.id).toArray()))}}setMarkMode(false)}}if(pointers.current.size<2)gesture.current=null;start.current=null};
 useEffect(()=>{
  if(!focusPart||focusPart.planId!==plan.id||size.w<=1||viewport.w<=1||focusPart.x<0||focusPart.y<0)return;
  setPage(focusPart.page||1);
  setView(v=>{const scale=Math.max(2,v.scale);return {scale,tx:(.5-focusPart.x)*width*scale,ty:(.5-focusPart.y)*height*scale}});
  onPartFocused?.();
 },[focusPart,plan.id,width,height,size.w,viewport.w,onPartFocused]);
 const primaryTools=<><div className="vc-group vc-toggles">
 <button type="button" aria-label="Markierungen" title="Markierungen" aria-expanded={showMarkTools} aria-controls="plan-mark-tools" onClick={()=>setShowMarkTools(open=>!open)}><MapPin size={16}/><span>Markierungen</span></button>
 <button type="button" aria-label="Anzeige &amp; Filter" title="Anzeige &amp; Filter" aria-expanded={showViewTools} aria-controls="plan-view-tools" onClick={()=>setShowViewTools(open=>!open)}><SlidersHorizontal size={16}/><span>Anzeige &amp; Filter</span></button>
 </div><div className="vc-group vc-zoom"><button type="button" title="Verkleinern" aria-label="Verkleinern" onClick={()=>zoomAt(1/1.25,{x:viewport.w/2,y:viewport.h/2})}><ZoomOut size={16}/></button><span className="vc-pct">{Math.round(view.scale*100)}%</span><button type="button" title="Vergrößern" aria-label="Vergrößern" onClick={()=>zoomAt(1.25,{x:viewport.w/2,y:viewport.h/2})}><ZoomIn size={16}/></button><button type="button" title="Plan einpassen" aria-label="Plan einpassen" onClick={()=>setView({scale:1,tx:0,ty:0})}><Maximize size={16}/></button><button type="button" title="Hilfe zum Planviewer" aria-label="Hilfe zum Planviewer" onClick={()=>notify(
 polygonMode?'Eckpunkte antippen. Die Fläche per Doppelklick oder mit „Schließen“ fertigstellen.':
 markMode?'Tippe auf den Plan, um einen Pin zu setzen.':
 'Tippe auf eine Fläche, um das zugeordnete Bauwerk oder Bauteil zu öffnen. Die Geometrie kannst du über „Fläche bearbeiten“ ändern. Verwende den Rechtsklick zum Entfernen eines Pins.'
)}>?</button>{onToggleMax&&!max&&<button type="button" title={max?'Vollbild beenden (Esc)':'Vollbild'} aria-label={max?'Vollbild beenden':'Vollbild'} aria-pressed={max} onClick={onToggleMax}>{max?<Minimize2 size={16}/>:<Maximize2 size={16}/>}</button>}</div></>;
 return <div className="viewer-wrap">{max&&<div className="plan-fullscreen-exit"><button type="button" onClick={onToggleMax}><Minimize2 size={17}/> Vollbild beenden</button></div>}<div className="viewer-controls" role="toolbar" aria-label="Planwerkzeuge">{toolbarHost&&!max?createPortal(primaryTools,toolbarHost):primaryTools}<div className="vc-group vc-main" id="plan-mark-tools" hidden={!showMarkTools}><button type="button" className={addOpen?'selected':''} onClick={()=>{if(polygonMode||editArea){void toggleMarkingAfterDiscard();return}setAddOpen(v=>!v);resetMarking()}}><Plus size={16}/> Markierung hinzufügen</button>{addOpen&&<><select aria-label="Markierungsobjekt" value={markTarget} disabled={polygonMode} onChange={event=>{
  setMarkTarget(event.target.value);setMarkBuilding('');setMarkEntity('');setPolygonTarget('');setMarkMode(false);
 }}><option value="building">Bauwerk</option><option value="part">Bauteil</option></select>
 {markTarget==='part'&&<select aria-label="Bauwerk für Bauteilmarkierung" value={markBuilding} disabled={polygonMode} onChange={event=>{
  setMarkBuilding(event.target.value);setMarkEntity('');setPolygonTarget('');setMarkMode(false);
 }}>
  <option value="">Bauwerk auswählen</option>
  {markGroups.map(group=><option key={group.id} value={group.id}>{group.name||'Ohne Bauwerk'}</option>)}
 </select>}
 <select aria-label={markTarget==='building'?'Bauwerk als Markierungsobjekt':'Bauteil als Markierungsobjekt'} value={markEntity}
  disabled={polygonMode||(markTarget==='part'&&!availableMarkParts.length)} onChange={event=>{
   setMarkEntity(event.target.value);setPolygonTarget(event.target.value);setMarkMode(false);
  }}>
  <option value="">{markTarget==='building'?'Bauwerk auswählen':'Bauteil auswählen'}</option>
  {markTarget==='building'?sortedBuildings.map(building=><option key={building.id} value={'building:'+building.id}>{building.name}</option>):
   availableMarkParts.map(part=><option key={part.id} value={'part:'+part.id}>{part.name}</option>)}
 </select>
 <button disabled={polygonMode} onClick={()=>{
  setNewBuilding(sortedBuildings.some(building=>building.id===markBuilding)?markBuilding:'');
  setCreating(true);setMarkMode(false);
 }}><Plus size={16}/> Neu erstellen</button><button disabled={!markEntity||polygonMode} className={markMode?'selected':''} onClick={()=>{setMarkMode(true);setPolygonMode(false);setPolygonPoints([])}}><MapPin size={16}/> Pin</button><button disabled={!markEntity||polygonMode} className={polygonMode?'selected':''} onClick={()=>{setPolygonMode(true);setPolygonTarget(markEntity);setMarkMode(false);setPolygonPoints([])}}><Pentagon size={16}/> Fläche</button></>}{polygonMode&&<>{!polygonColor&&<label className="area-color-control" title="Flächenfarbe">Farbe <input type="color" aria-label="Farbe der neuen Fläche" value={areaColor} onChange={e=>setAreaColor(e.target.value)}/></label>}<button disabled={polygonPoints.length<3} onClick={()=>void savePolygon()}><Check size={16}/> Schließen</button><button disabled={!polygonPoints.length} onClick={()=>setPolygonPoints(p=>p.slice(0,-1))}><Undo2 size={16}/></button><button aria-label="Fläche verwerfen" onClick={()=>void discardMarking()}><X size={16}/></button></>}{selectedPin&&<><button className="danger" onClick={()=>{const pin=parts.find(p=>p.id===selectedPin);if(pin)void deletePin(pin).then(()=>setSelectedPin(''))}}><Trash2 size={16}/> Pin entfernen</button><button onClick={()=>setSelectedPin('')}><X size={16}/></button></>}{showAreas&&areas.some(a=>a.markerType!=='pin'&&a.page===page)&&!markMode&&!polygonMode&&!editArea&&<select aria-label="Flächenmarkierung bearbeiten" value="" onChange={e=>{
 const area=areas.find(a=>a.id===e.target.value);
 if(!area)return;
 setAreaColor(area.color||'#2674c7');setEditArea(area.id);setEditPoints(area.points.map(p=>({...p})));setAddOpen(false);
 }}><option value="">Fläche bearbeiten …</option>{areas.filter(a=>a.markerType!=='pin'&&a.page===page).map(a=><option key={a.id} value={a.id}>{(a.entityType==='building'?buildings:parts).find(item=>item.id===a.entityId)?.name||'Fläche'}</option>)}</select>}{editArea&&<>{originalArea&&!buildingColorFor(originalArea.entityType+':'+originalArea.entityId)&&<label className="area-color-control" title="Flächenfarbe">Farbe <input type="color" aria-label="Flächenfarbe wählen" value={areaColor} onChange={e=>setAreaColor(e.target.value)}/></label>}<button onClick={()=>void saveEdit()} disabled={editPoints.length<3}><Save size={16}/> Fläche speichern</button><button onClick={()=>void discardMarking()}><X size={16}/> Abbrechen</button><button className="danger" onClick={()=>void deleteArea(editArea)}><Trash2 size={16}/> Fläche entfernen</button></>}<button type="button" title="Pins verschieben" aria-label="Pins verschieben" aria-pressed={movePins} className={movePins?'selected':''} onClick={()=>setMovePins(v=>!v)}><Move size={16}/><span className="lbl">Pins verschieben</span></button></div><div className="vc-group vc-view" id="plan-view-tools" hidden={!showViewTools}><fieldset className="marker-options"><legend>Transparenz</legend><label><input type="checkbox" checked={transparentPins} onChange={e=>setTransparentPins(e.target.checked)}/> Pins</label><label><input type="checkbox" checked={transparentAreas} onChange={e=>setTransparentAreas(e.target.checked)}/> Flächen</label></fieldset><fieldset className="marker-options"><legend>Anzeigen</legend><label><input type="checkbox" checked={showPins} onChange={e=>setShowPins(e.target.checked)}/> Pins</label><label><input type="checkbox" checked={showAreas} onChange={e=>setShowAreas(e.target.checked)}/> Flächen</label></fieldset><select aria-label="Kategorie filtern" value={categoryFilter} onChange={e=>setCategoryFilter(e.target.value)}><option value="">Alle Kategorien</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div></div>{creating&&createPortal(<GuardedDialog value={[newName,newShort,newBuilding,newBuildingColor]} onDiscard={()=>{setCreating(false);setNewName('');setNewShort('');setNewBuildingColor(DEFAULT_BUILDING_COLOR)}}>{requestClose=><div className="modal small" role="dialog" aria-modal="true" aria-label="Objekt anlegen"><h2>{markTarget==='building'?'Neues Bauwerk':'Neues Bauteil'}</h2><label>Vollständige Bezeichnung<input autoFocus value={newName} onChange={e=>setNewName(e.target.value)}/></label><label>Kurzbezeichnung (max. 5 Zeichen)<input maxLength={5} value={newShort} onChange={e=>setNewShort(e.target.value)}/></label>{markTarget==='building'&&<label>Farbe im Plan<input className="color-swatch" type="color" value={newBuildingColor} onChange={e=>setNewBuildingColor(e.target.value)}/></label>}{markTarget==='part'&&<label>Bauwerk<select value={newBuilding} onChange={e=>setNewBuilding(e.target.value)}><option value="">Bauwerk auswählen</option>{sortedBuildings.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label>}<div className="modal-actions"><button onClick={requestClose}><X size={16}/> Abbrechen</button><button className="primary" disabled={!newName.trim()||!newShort.trim()||(markTarget==='part'&&!newBuilding)} onClick={()=>void createEntity()}><Save size={16}/> Anlegen</button></div></div>}</GuardedDialog>,document.body)}<div className={'viewer '+(max?'viewer-max':'')} ref={stage} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onDoubleClick={e=>{e.preventDefault();if(polygonMode){const r=stage.current!.getBoundingClientRect();const q=locate({x:e.clientX-r.left,y:e.clientY-r.top});const pts=[...polygonPoints];if(q.x>=0&&q.x<=1&&q.y>=0&&q.y<=1&&(!pts.length||Math.hypot(pts[pts.length-1].x-q.x,pts[pts.length-1].y-q.y)>.008))pts.push(q);void savePolygon(pts)}else if(!markMode){const r=stage.current!.getBoundingClientRect();zoomAt(1.7,{x:e.clientX-r.left,y:e.clientY-r.top})}}}>
 


 <div className="viewer-sheet" style={{width,height,transform:`translate(calc(-50% + ${view.tx}px),calc(-50% + ${view.ty}px)) scale(${view.scale})`}}><canvas ref={canvas} style={{width:'100%',height:'100%'}}/>{detailPage&&<PdfPlanDetail page={detailPage} viewportRef={stage} view={view}/>}<svg viewBox="0 0 1000 1000" preserveAspectRatio="none" style={{position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none'}}>{areas.filter(a=>showAreas&&a.page===page).map(a=>{const points=(editArea===a.id?editPoints:a.points).map(pt=>`${pt.x*1000},${pt.y*1000}`).join(' ');return a.markerType==='pin'?null:<g key={a.id}><polygon opacity={transparentAreas?0.25:1} points={points} fill={markerColor(a)} fillOpacity={transparentAreas?0.035:0.18} stroke={editArea===a.id?'#e63946':markerColor(a)} strokeWidth={2/Math.max(1,view.scale)} vectorEffect="non-scaling-stroke"/></g>})}{polygonPoints.length>0&&<polyline points={polygonPoints.map(pt=>`${pt.x*1000},${pt.y*1000}`).join(' ')} fill="none" stroke={polygonColor||areaColor} strokeWidth={3/Math.max(1,view.scale)} vectorEffect="non-scaling-stroke"/>}</svg>{areas.filter(a=>showAreas&&a.page===page).map(a=>{const label=a.entityType==='building'?buildings.find(b=>b.id===a.entityId):parts.find(p=>p.id===a.entityId);const pt=a.points.reduce((acc,p)=>({x:acc.x+p.x/a.points.length,y:acc.y+p.y/a.points.length}),{x:0,y:0});return <button key={'label'+a.id} className={'area-label '+(a.markerType==='pin'?'area-pin':'')} title={(label?.name||'Unbekannt')+' – Klicken zum Bearbeiten'} style={{left:`${pt.x*100}%`,top:`${pt.y*100}%`,backgroundColor:a.entityType==='building'?markerColor(a):undefined,color:a.entityType==='building'?readableOn(markerColor(a)):undefined,transform:`translate(-50%,-50%) scale(${1/view.scale})`}} onClick={e=>{e.stopPropagation();if(!markMode&&!polygonMode)openArea(a)}}
 onContextMenu={e=>{e.preventDefault();e.stopPropagation();if(a.markerType==='pin'){void deleteArea(a.id,'Diesen Bauwerks-Pin vom Plan entfernen?');return}setAreaColor(a.color||DEFAULT_BUILDING_COLOR);setEditArea(a.id);setEditPoints(a.points.map(p=>({...p})));setMarkMode(false);setPolygonMode(false);setAddOpen(false)}}><Pencil size={10}/>{label?.shortName||label?.name?.slice(0,5)||'Fläche'}</button>})}{editArea&&editPoints.map((pt,i)=><button key={'vertex'+i} className="area-vertex" title={'Eckpunkt '+(i+1)+' verschieben'} style={{left:`${pt.x*100}%`,top:`${pt.y*100}%`,transform:`translate(-50%,-50%) scale(${1/Math.max(1,view.scale)})`}} onPointerDown={e=>{e.stopPropagation();e.currentTarget.setPointerCapture(e.pointerId);setDragVertex(i)}} onPointerMove={e=>{if(dragVertex!==i)return;e.stopPropagation();const r=stage.current!.getBoundingClientRect(),q=locate({x:e.clientX-r.left,y:e.clientY-r.top});setEditPoints(old=>old.map((p,j)=>j===i?{x:clamp(q.x,0,1),y:clamp(q.y,0,1)}:p))}} onPointerUp={e=>{e.stopPropagation();setDragVertex(-1)}}/>)}{parts.filter(p=>showPins&&(!categoryFilter||p.categoryId===categoryFilter)&&p.planId===plan.id&&(p.page||1)===page&&p.x>=0&&p.y>=0).map(p=><button type="button" className="plan-pin" key={p.id} style={{left:`${p.x*100}%`,top:`${p.y*100}%`,opacity:transparentPins?.35:(p.pinOpacity??100)/100,transform:`translate(-50%,-50%) scale(${1/view.scale})`,borderRadius:p.pinShape==='Quadrat'?'2px':p.pinShape==='Rechteck'?'4px':p.pinShape==='Oval'?'50%':p.pinShape==='Raute'?'2px':p.pinShape==='Dreieck'?'2px':'50%',clipPath:p.pinShape==='Dreieck'?'polygon(50% 0%,0% 100%,100% 100%)':p.pinShape==='Raute'?'polygon(50% 0%,100% 50%,50% 100%,0% 50%)':undefined,background:categories.find(c=>c.id===p.categoryId)?.color||'#2674c7',color:readableOn(categories.find(c=>c.id===p.categoryId)?.color||'#2674c7')}} title={p.name} onPointerDown={e=>{if(movePins){e.stopPropagation();e.currentTarget.setPointerCapture(e.pointerId)}}} onPointerUp={e=>{if(!movePins)return;e.stopPropagation();const rect=stage.current?.getBoundingClientRect();if(!rect)return;const q=locate({x:e.clientX-rect.left,y:e.clientY-rect.top});if(q.x<0||q.x>1||q.y<0||q.y>1)return;void db.parts.update(p.id,{x:q.x,y:q.y,planId:plan.id,page}).then(()=>onReload?.())}} onContextMenu={e=>{e.preventDefault();e.stopPropagation();void deletePin(p)}} onClick={e=>{e.stopPropagation();if(!movePins){setSelectedPin(p.id);onSelect(p)}}}>{(p.shortName||p.number||p.name.slice(0,2)).slice(0,5).toUpperCase()}</button>)}</div>
 {buildingDraft&&<BuildingEditor building={buildingDraft} onClose={()=>setBuildingDraft(null)} onSaved={async()=>{await onReload?.()}}/>}{pdf&&pages>1&&<div className="viewer-pages"><button disabled={page<=1} onClick={()=>setPage(n=>n-1)}>‹</button>Seite {page} / {pages}<button disabled={page>=pages} onClick={()=>setPage(n=>n+1)}>›</button></div>}{showPins&&<div className="viewer-pin-count">{parts.filter(p=>p.planId===plan.id&&(p.page||1)===page&&(!categoryFilter||p.categoryId===categoryFilter)).length} Bauteile auf dieser Seite</div>}</div></div>
}
