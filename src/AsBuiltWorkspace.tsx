import {withLoading} from './LoadingIndicator';
import AreaHeading from './AreaHeading';
import GuardedDialog from './GuardedDialog';
import PdfPlanDetail from './PdfPlanDetail';
import {downloadCsv} from './csvExport';
import {downloadBlob,projectExportName} from './pdfExport';
import {changeBuildingIds,changeKey,changePartIds,uniqueChanges} from './asBuiltGroups';
import {showError} from './dialogs';
import {confirmDialog} from './dialogs';
import {EditorTools,ExportMenu} from './EditorTools';
import {Undo2,Redo2,Maximize,PanelRightClose,PanelRightOpen} from 'lucide-react';
import {newA4Page,drawContained,exportA4Canvases} from './printLayout';
import {flushSync} from 'react-dom';
import React,{useEffect,useRef,useState} from 'react';
import * as pdfjs from 'pdfjs-dist';
import {db,uid,type Plan,type Part,type Building,type Category,type AsBuiltChange} from './db';
pdfjs.GlobalWorkerOptions.workerSrc=new URL('pdfjs-dist/build/pdf.worker.min.mjs',import.meta.url).toString();
type Tool='navigate'|'select'|'pen'|'line'|'rectangle'|'circle'|'arrow'|'text';
type Point={x:number;y:number};
type ChangeHistory={before:AsBuiltChange|null;after:AsBuiltChange|null;related?:{before:AsBuiltChange[];after:AsBuiltChange[]}};
const byName=(a:{name:string},b:{name:string})=>a.name.localeCompare(b.name,'de',{numeric:true,sensitivity:'base'});
const toggleId=(ids:string[],id:string)=>ids.includes(id)?ids.filter(item=>item!==id):[...ids,id];
const changeDetails=(change:AsBuiltChange)=>({
 number:change.number,name:change.name,description:change.description,date:change.date,status:change.status,
 partId:change.partId,partIds:change.partIds,buildingIds:change.buildingIds,categoryIds:change.categoryIds
});
export default function AsBuiltWorkspace({shortName,projectId,plans,parts,buildings,categories,initialPlanId}:{shortName?:string;initialPlanId:string;projectId:string;plans:Plan[];parts:Part[];buildings:Building[];categories:Category[]}){
 const [history,setHistory]=useState<ChangeHistory[]>([]),[future,setFuture]=useState<ChangeHistory[]>([]),[moving,setMoving]=useState<{id:string;origin:Point;original:AsBuiltChange}|null>(null),[planId,setPlanId]=useState(initialPlanId||plans[0]?.id||''),[page,setPage]=useState(1),[pageCount,setPageCount]=useState(1),[changes,setChanges]=useState<AsBuiltChange[]>([]),[tool,setTool]=useState<Tool>('pen'),[draw,setDraw]=useState<Point[]|null>(null),[active,setActive]=useState<string[]>([]),[editing,setEditing]=useState<AsBuiltChange|null>(null),[activeGroup,setActiveGroup]=useState<string>(''),[zoom,setZoom]=useState(100),[strokeColor,setStrokeColor]=useState('#e63946'),[strokeWidth,setStrokeWidth]=useState(3);
 const [detailPage,setDetailPage]=useState<pdfjs.PDFPageProxy|null>(null);
 const scroll=useRef<HTMLDivElement>(null),paper=useRef<HTMLDivElement>(null);
 const [fill,setFill]=useState(false),[opacity,setOpacity]=useState(.3);const canvas=useRef<HTMLCanvasElement>(null),svg=useRef<SVGSVGElement>(null),start=useRef<Point|null>(null);const plan=plans.find(p=>p.id===planId);const refresh=async()=>setChanges(await db.asBuilt.where('projectId').equals(projectId).toArray());
 useEffect(()=>{refresh()},[projectId]);useEffect(()=>{if(!plans.some(p=>p.id===planId))setPlanId(plans[0]?.id||'')},[plans,planId]);
 useEffect(()=>{setPage(1);setPageCount(1);setActiveGroup('')},[planId]);useEffect(()=>{setActiveGroup('')},[page]);
 useEffect(()=>{setDetailPage(null);if(!plan)return;let cancelled=false;let task:pdfjs.PDFDocumentLoadingTask|undefined;let render:pdfjs.RenderTask|undefined;let url='';(async()=>{try{const c=canvas.current;if(!c)return;if(plan.mime==='application/pdf'||plan.name.toLowerCase().endsWith('.pdf')){task=pdfjs.getDocument({data:new Uint8Array(await plan.blob.arrayBuffer())});const pdf=await task.promise;if(cancelled)return;setPageCount(pdf.numPages);const pg=await pdf.getPage(page);const v=pg.getViewport({scale:Math.min(2,Math.max(1,window.devicePixelRatio||1))});if(cancelled)return;c.width=v.width;c.height=v.height;setDetailPage(pg);render=pg.render({canvasContext:c.getContext('2d')!,viewport:v});await render.promise}else{url=URL.createObjectURL(plan.blob);const img=new Image();img.src=url;await img.decode();if(cancelled)return;c.width=img.naturalWidth;c.height=img.naturalHeight;c.getContext('2d')?.drawImage(img,0,0)}}catch(e){if(!cancelled)showError('Plan konnte nicht angezeigt werden: '+String(e))}})();return()=>{cancelled=true;render?.cancel();task?.destroy().catch(()=>{});if(url)URL.revokeObjectURL(url)}},[planId,page,plan]);
 useEffect(()=>{
  const surface=paper.current,viewport=scroll.current;
  if(!surface||!viewport)return;
  const wheel=(event:WheelEvent)=>{
   if(!event.deltaY)return;
   event.preventDefault();
   const rect=surface.getBoundingClientRect();
   const anchorX=(event.clientX-rect.left)/rect.width,anchorY=(event.clientY-rect.top)/rect.height;
   const percent=parseFloat(surface.style.width);
   const delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?viewport.clientHeight:1);
   const next=Math.round(Math.min(300,Math.max(50,percent*Math.exp(-delta*.002))));
   if(next===percent)return;
   flushSync(()=>setZoom(next));
   const resized=surface.getBoundingClientRect();
   viewport.scrollLeft+=resized.left+anchorX*resized.width-event.clientX;
   viewport.scrollTop+=resized.top+anchorY*resized.height-event.clientY;
  };
  surface.addEventListener('wheel',wheel,{passive:false});
  return()=>surface.removeEventListener('wheel',wheel);
 },[!!plan]);
 const point=(e:React.PointerEvent):Point=>{const r=svg.current!.getBoundingClientRect();return{x:Math.max(0,Math.min(1000,(e.clientX-r.left)/r.width*1000)),y:Math.max(0,Math.min(1000,(e.clientY-r.top)/r.height*1000))}};
 const down=(e:React.PointerEvent)=>{if(!plan||tool==='navigate')return;if(e.pointerType==='touch'&&e.isPrimary===false)return;const p=point(e);if(tool==='select'){const hit=[...visible].reverse().find(c=>c.points.some(q=>Math.hypot(q.x-p.x,q.y-p.y)<25));if(hit){setMoving({id:hit.id,origin:p,original:{...hit,points:hit.points.map(q=>({...q}))}});svg.current?.setPointerCapture(e.pointerId)}return;}if(tool==='text'){start.current=p;return;}start.current=p;setDraw([p]);svg.current?.setPointerCapture(e.pointerId)};
 const move=(e:React.PointerEvent)=>{const p=point(e);if(moving){setChanges(old=>old.map(c=>c.id===moving.id?{...c,points:moving.original.points.map(q=>({x:Math.max(0,Math.min(1000,q.x+p.x-moving.origin.x)),y:Math.max(0,Math.min(1000,q.y+p.y-moving.origin.y))}))}:c));return;}if(!start.current)return;setDraw(prev=>prev?(tool==='pen'?[...prev,p]:[start.current!,p]):null)};
 const up=(e:React.PointerEvent)=>{if(moving){const changed=changes.find(c=>c.id===moving.id);if(changed){void db.asBuilt.put(changed).then(()=>{setHistory(h=>[...h,{before:moving.original,after:changed}]);setFuture([])});}setMoving(null);return;}if(tool==='text'&&start.current&&plan){const p=start.current;start.current=null;void addToGroup({id:uid(),projectId,planId,page,number:'B-'+String(new Set(changes.map(c=>c.groupId||c.id)).size+1).padStart(3,'0'),name:'',description:'',date:new Date().toISOString().slice(0,10),partId:'',categoryIds:categories[0]?[categories[0].id]:[],status:'Erfasst',tool:'text',points:[p,p],created:Date.now(),color:strokeColor,strokeWidth,text:''});return;}if(!start.current||!draw||!plan)return;if(tool==='navigate'||tool==='select')return;const pts=tool==='pen'?[...draw,point(e)]:[start.current,point(e)];start.current=null;setDraw(null);if(pts.length<2||Math.hypot(pts[0].x-pts[pts.length-1].x,pts[0].y-pts[pts.length-1].y)<3)return;void addToGroup({id:uid(),projectId,planId,page,number:'B-'+String(new Set(changes.map(c=>c.groupId||c.id)).size+1).padStart(3,'0'),name:'',description:'',date:new Date().toISOString().slice(0,10),partId:'',categoryIds:categories[0]?[categories[0].id]:[],status:'Erfasst',tool,points:pts,created:Date.now(),color:strokeColor,strokeWidth,fill,opacity})};
 const fingers=useRef(new Map<number,Point>());
 const navigating=useRef(false);
 const pinch=useRef<{distance:number;zoom:number;anchor:Point}|null>(null);
 const cancelStroke=()=>{
  start.current=null;setDraw(null);
  if(moving)setChanges(rows=>rows.map(row=>row.id===moving.id?moving.original:row));
  setMoving(null);
 };
 const pointerDown=(event:React.PointerEvent<SVGSVGElement>)=>{
  event.currentTarget.setPointerCapture(event.pointerId);
  if(event.pointerType==='touch'){
   fingers.current.set(event.pointerId,{x:event.clientX,y:event.clientY});
   if(fingers.current.size===2){
    cancelStroke();navigating.current=true;
    const [a,b]=Array.from(fingers.current.values());
    const rect=event.currentTarget.getBoundingClientRect();
    pinch.current={distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),zoom,
     anchor:{x:((a.x+b.x)/2-rect.left)/rect.width,y:((a.y+b.y)/2-rect.top)/rect.height}};
   }
   if(navigating.current)return;
  }
  down(event);
 };
 const pointerMove=(event:React.PointerEvent<SVGSVGElement>)=>{
  const previous=fingers.current.get(event.pointerId);
  const viewport=scroll.current;
  if(previous&&viewport){
   fingers.current.set(event.pointerId,{x:event.clientX,y:event.clientY});
   const gesture=pinch.current;
   if(gesture&&fingers.current.size===2){
    const [a,b]=Array.from(fingers.current.values());
    const scale=gesture.zoom*Math.hypot(a.x-b.x,a.y-b.y)/gesture.distance;
    flushSync(()=>setZoom(Math.round(Math.min(300,Math.max(50,scale)))));
    const rect=event.currentTarget.getBoundingClientRect();
    viewport.scrollLeft+=rect.left+gesture.anchor.x*rect.width-(a.x+b.x)/2;
    viewport.scrollTop+=rect.top+gesture.anchor.y*rect.height-(a.y+b.y)/2;
    return;
   }
   if(navigating.current)return;
   if(tool==='navigate'){
    viewport.scrollBy(previous.x-event.clientX,previous.y-event.clientY);return;
   }
  }
  move(event);
 };
 const pointerEnd=(event:React.PointerEvent<SVGSVGElement>,cancelled=false)=>{
  fingers.current.delete(event.pointerId);
  if(navigating.current){
   if(fingers.current.size<2)pinch.current=null;
   if(!fingers.current.size)navigating.current=false;
   return;
  }
  if(cancelled)cancelStroke();else up(event);
 };
 const save=async()=>{
  if(!editing?.name.trim())return;
  const groupId=editing.groupId||editing.id;
  const partIds=changePartIds(editing);
  const after={...editing,groupId,buildingIds:changeBuildingIds(editing,parts),partIds,partId:partIds[0]||''};
  try{
   const item=await db.transaction('rw',db.asBuilt,async()=>{
    const before=await db.asBuilt.get(editing.id)||null;
    const siblings=before?await db.asBuilt.where('projectId').equals(projectId)
     .filter(change=>change.id!==editing.id&&(change.groupId||change.id)===groupId).toArray():[];
    const linked=siblings.map(change=>({...change,...changeDetails(after)}));
    await db.asBuilt.bulkPut([after,...linked]);
    return {before,after,related:{before:siblings,after:linked}};
   });
   setHistory(h=>[...h,item]);setFuture([]);setActiveGroup(groupId);setEditing(null);await refresh();
  }catch(error){showError(String(error))}
 };
 const addToGroup=async(record:AsBuiltChange)=>{
  const leader=changes.find(c=>(c.groupId||c.id)===activeGroup&&c.planId===planId&&c.page===page);
  if(!leader){setEditing(record);return}
  const linked={...record,groupId:activeGroup,...changeDetails(leader)};
  await db.asBuilt.put(linked);setHistory(h=>[...h,{before:null,after:linked}]);setFuture([]);refresh();
 };
 const deleteGroup=async(groupId:string)=>{if(!(await confirmDialog('Gesamte Bestandsänderung mit allen Zeichenelementen endgültig löschen?')))return;const members=changes.filter(c=>(c.groupId||c.id)===groupId);await db.asBuilt.bulkDelete(members.map(c=>c.id));if(activeGroup===groupId)setActiveGroup('');setHistory([]);setFuture([]);refresh()};
 const mergeGroup=async(groupId:string)=>{if(!activeGroup||activeGroup===groupId)return;const target=changes.find(c=>(c.groupId||c.id)===activeGroup);if(!target)return;const members=changes.filter(c=>(c.groupId||c.id)===groupId);await db.asBuilt.bulkPut(members.map(c=>({...c,groupId:activeGroup,...changeDetails(target)})));setHistory([]);setFuture([]);refresh()};
 const apply=async(item:ChangeHistory,reverse:boolean)=>{
  const record=reverse?item.before:item.after;
  const related=reverse?item.related?.before:item.related?.after;
  await db.transaction('rw',db.asBuilt,async()=>{
   if(record)await db.asBuilt.bulkPut([record,...(related||[])]);
   else await db.asBuilt.delete((reverse?item.after:item.before)!.id);
  });
  await refresh();
 };
 const undo=async()=>{const item=history[history.length-1];if(!item)return;await apply(item,true);setHistory(h=>h.slice(0,-1));setFuture(f=>[...f,item])};
 const redo=async()=>{const item=future[future.length-1];if(!item)return;await apply(item,false);setFuture(f=>f.slice(0,-1));setHistory(h=>[...h,item])};
 const exportChanges=()=>{const data={format:'sbau.akte-Bestandsaenderungen',version:'0.33.0',projectId,planId,planName:plan?.name,revision:plan?.revision,exported:new Date().toISOString(),changes:changes.filter(c=>c.planId===planId)};downloadBlob(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),projectExportName('sbau.akte_Bestandsaenderungen_'+(plan?.number||'Plan')+'.json',shortName))};
 const exportPNG=()=>withLoading(async()=>{
  if(!plan)return;
  try{
   const rendered=await renderedPlan();
   const blob=await new Promise<Blob|null>(resolve=>rendered.toBlob(resolve,'image/png'));
   if(!blob)throw Error('PNG konnte nicht erstellt werden.');
   downloadBlob(blob,projectExportName(`Bestandsplan_${plan.number||'Plan'}_Rev-${plan.revision||'0'}_S${page}.png`,shortName));
  }catch(error){showError('PNG-Export fehlgeschlagen: '+String(error))}
 });
 useEffect(()=>{const handler=(e:KeyboardEvent)=>{if(e.key==='Escape'){setDraw(null);setMoving(null);start.current=null;setTool('navigate')}};window.addEventListener('keydown',handler);return()=>window.removeEventListener('keydown',handler)},[]);
 const renderedPlan=async()=>{const base=canvas.current,overlay=svg.current;if(!base||!overlay||!plan)throw new Error('Kein Plan ausgewählt');const out=document.createElement('canvas');out.width=base.width;out.height=base.height;const ctx=out.getContext('2d');if(!ctx)throw new Error('Canvas nicht verfügbar');ctx.drawImage(base,0,0);const clone=overlay.cloneNode(true) as SVGSVGElement;clone.setAttribute('xmlns','http://www.w3.org/2000/svg');clone.setAttribute('width',String(out.width));clone.setAttribute('height',String(out.height));const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)],{type:'image/svg+xml'}));try{const img=new Image();img.src=url;await img.decode();ctx.drawImage(img,0,0,out.width,out.height)}finally{URL.revokeObjectURL(url)}return out};
 const exportPdf=()=>withLoading(async()=>{if(!plan)return;try{const rendered=await renderedPlan();const {canvas:sheet,ctx}=newA4Page();drawContained(ctx,rendered,rendered.width,rendered.height);await exportA4Canvases([sheet],`Bestandsplan · ${plan.number||plan.name} · Planseite ${page}`,projectExportName(`Bestandsplan_${plan.number||'Plan'}_Seite_${page}.pdf`,shortName))}catch(e){showError('PDF-Export fehlgeschlagen: '+String(e))}});
 const [sideOpen,setSideOpen]=useState(true);
 const [hiddenChanges,setHiddenChanges]=useState<string[]>([]);
 const available=changes.filter(c=>c.planId===planId&&c.page===page&&(active.length===0||c.categoryIds.some(id=>active.includes(id))));
 const visibilityKey=(change:AsBuiltChange)=>change.planId+'|'+changeKey(change);
 const visible=available.filter(change=>!hiddenChanges.includes(visibilityKey(change)));
 const groups=available.filter((c,i,arr)=>arr.findIndex(x=>(x.groupId||x.id)===(c.groupId||c.id))===i);
 const toggleChange=(change:AsBuiltChange)=>{
  const key=visibilityKey(change);
  setHiddenChanges(ids=>ids.includes(key)?ids.filter(id=>id!==key):[...ids,key]);
 };

 const color=(c:AsBuiltChange)=>c.color||categories.find(k=>c.categoryIds.includes(k.id))?.color||'#1768ae';
 const shape=(c:AsBuiltChange,preview=false)=>{const a=c.points[0],b=c.points[c.points.length-1];if(!a||!b)return null;const props={fill:(c.tool==='circle'||c.tool==='rectangle')&&(preview?fill:c.fill)?(preview?strokeColor:color(c)):'none',fillOpacity:preview?opacity:(c.opacity??.3),stroke:preview?strokeColor:color(c),strokeWidth:preview?strokeWidth:(c.strokeWidth??3),strokeLinecap:'round' as const,strokeLinejoin:'round' as const};if(c.tool==='text')return <text x={a.x} y={a.y} fill={preview?'#1768ae':color(c)} fontSize={26} stroke="none">{c.text||c.name}</text>;if(c.tool==='circle')return <circle cx={(a.x+b.x)/2} cy={(a.y+b.y)/2} r={Math.hypot(b.x-a.x,b.y-a.y)/2} {...props}/>;if(c.tool==='rectangle')return <rect x={Math.min(a.x,b.x)} y={Math.min(a.y,b.y)} width={Math.abs(a.x-b.x)} height={Math.abs(a.y-b.y)} {...props}/>;if(c.tool==='line')return <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} {...props}/>;if(c.tool==='arrow'){const ang=Math.atan2(b.y-a.y,b.x-a.x),len=22;return <g {...props}><line x1={a.x} y1={a.y} x2={b.x} y2={b.y}/><path d={`M ${b.x-Math.cos(ang-.55)*len} ${b.y-Math.sin(ang-.55)*len} L ${b.x} ${b.y} L ${b.x-Math.cos(ang+.55)*len} ${b.y-Math.sin(ang+.55)*len}`}/></g>}return <polyline points={c.points.map(p=>`${p.x},${p.y}`).join(' ')} {...props}/>};
 const exportCSV=()=>{const header=['Nummer','Bezeichnung','Datum','Status','Bauwerke','Bauteile','Kategorien','Beschreibung'];const rows=uniqueChanges(changes.filter(c=>c.planId===planId)).map(c=>[c.number,c.name,c.date,c.status,buildings.filter(building=>changeBuildingIds(c,parts).includes(building.id)).sort(byName).map(building=>building.name).join('; '),parts.filter(part=>changePartIds(c).includes(part.id)).sort(byName).map(part=>part.name).join('; '),c.categoryIds.map(id=>categories.find(k=>k.id===id)?.name||'').join('; '),c.description]);downloadCsv([header,...rows],projectExportName('sbau.akte_Bestandsaenderungen.csv',shortName))};
 const selectedParts=editing?changePartIds(editing):[];
 const selectedBuildings=editing?changeBuildingIds(editing,parts):[];
 const sortedBuildings=[...buildings].sort(byName);
 const availableParts=[...parts].sort(byName);
 const updateScope=(buildingIds:string[],partIds:string[])=>{
  if(editing)setEditing({...editing,buildingIds,partIds,partId:partIds[0]||''});
 };
 const partOptions=(list:Part[])=>list.map(part=><label key={part.id}>
  <input type="checkbox" checked={selectedParts.includes(part.id)} onChange={()=>updateScope(selectedBuildings,toggleId(selectedParts,part.id))}/>{part.name}
 </label>);
 const unassignedParts=availableParts.filter(part=>!buildings.some(building=>building.id===part.buildingId));
 return <div className="asbuilt"><div className="drawing-controls"><AreaHeading area="Bestandsplanung"/><label className="asbuilt-color">Zeichenfarbe <input aria-label="Zeichenfarbe" type="color" value={strokeColor} onChange={e=>setStrokeColor(e.target.value)}/></label><label><input type="checkbox" checked={fill} onChange={e=>setFill(e.target.checked)}/> Fläche füllen</label><label>Deckkraft<input type="range" min="0.1" max="1" step="0.1" value={opacity} onChange={e=>setOpacity(Number(e.target.value))}/></label><label>Strichstärke <input type="range" min="1" max="16" step="1" value={strokeWidth} onChange={e=>setStrokeWidth(Number(e.target.value))} aria-label="Strichstärke Bestandsplanung"/><output>{strokeWidth} px</output></label>{plan&&<div className="asbuilt-zoom"><button aria-label="Verkleinern" onClick={()=>setZoom(z=>Math.max(50,z-25))}>−</button>{zoom}%<button aria-label="Vergrößern" onClick={()=>setZoom(z=>Math.min(300,z+25))}>+</button><button aria-label="Plan einpassen" title="Plan einpassen" onClick={()=>setZoom(100)}><Maximize size={17}/></button></div>}</div><div className="asbuilt-bar"><strong>Planstand {plan?.revision||"ohne Revision"}</strong><select aria-label="Plan" value={planId} onChange={e=>setPlanId(e.target.value)}>{plans.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><EditorTools tools={['navigate','select','pen','line','rectangle','circle','arrow','text'] as Tool[]} value={tool} onChange={setTool}/><button type="button" disabled={!history.length} onClick={undo} title="Rückgängig" aria-label="Rückgängig"><Undo2 size={19}/></button><button type="button" disabled={!future.length} onClick={redo} title="Wiederholen" aria-label="Wiederholen"><Redo2 size={19}/></button><ExportMenu disabled={!plan} items={[
 {label:'PDF herunterladen',action:()=>void exportPdf()},
 {label:'Plan als PNG herunterladen',action:exportPNG},
 {label:'Änderungen sichern (JSON)',action:exportChanges},
 {label:'CSV exportieren',action:exportCSV},
 ]}/></div><div className="asbuilt-body"><div className="asbuilt-main">{plan?<><div className="asbuilt-scroll" ref={scroll}><div className="asbuilt-paper" ref={paper} style={{width:`${zoom}%`}}><canvas ref={canvas}/>{detailPage&&<PdfPlanDetail page={detailPage} viewportRef={scroll} view={zoom}/>}<svg ref={svg} viewBox="0 0 1000 1000" preserveAspectRatio="none" onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={event=>pointerEnd(event)} onPointerCancel={event=>pointerEnd(event,true)} style={{touchAction:'none' ,cursor:tool==='select'?'grab':tool==='navigate'?'move':'crosshair'}}>{visible.map(c=><g key={c.id}>{shape(c)}</g>)}{draw&&shape({tool,points:draw} as AsBuiltChange,true)}</svg></div></div>{pageCount>1&&<div className="asbuilt-pages"><button disabled={page===1} onClick={()=>setPage(p=>p-1)}>Zurück</button>Seite {page} / {pageCount}<button disabled={page===pageCount} onClick={()=>setPage(p=>p+1)}>Weiter</button></div>}</>:<p>Bitte zuerst einen Übersichtsplan hochladen.</p>}</div><button type="button" className="asbuilt-side-toggle" aria-expanded={sideOpen} aria-controls="asbuilt-changes" title={sideOpen?'Bestandsänderungen einklappen':'Bestandsänderungen öffnen'} aria-label={sideOpen?'Bestandsänderungen einklappen':'Bestandsänderungen öffnen'} onClick={()=>setSideOpen(open=>!open)}>{sideOpen?<PanelRightClose size={18}/>:<PanelRightOpen size={18}/>}</button><aside id="asbuilt-changes" className="asbuilt-side" hidden={!sideOpen}><h3>Bestandsänderungen ({groups.length})</h3><p>Eine Änderung kann mehrere Linien, Pfeile, Texte und andere Zeichenelemente enthalten.</p><div className="asbuilt-group-controls"><button className={!activeGroup?'primary':''} onClick={()=>setActiveGroup('')}>+ Neue Änderung</button><button disabled={!activeGroup} onClick={()=>setActiveGroup('')}>Änderung abschließen</button></div>{activeGroup&&<p><strong>Aktiv:</strong> {changes.find(c=>(c.groupId||c.id)===activeGroup)?.number||'Änderung'} – alle neuen Zeichenelemente werden zugeordnet.</p>}<details><summary>Kategorien filtern {active.length?'('+active.length+')':''}</summary><button onClick={()=>setActive([])}>Alle anzeigen</button>{categories.map(c=><label key={c.id}><input type="checkbox" checked={active.includes(c.id)} onChange={e=>setActive(old=>e.target.checked?[...old,c.id]:old.filter(x=>x!==c.id))}/>{c.name}</label>)}</details><div className="asbuilt-list">{groups.map(c=>{const groupId=c.groupId||c.id;const members=available.filter(x=>(x.groupId||x.id)===groupId);return <div key={groupId} className="asbuilt-item" style={{outline:activeGroup===groupId?'2px solid #3984d8':undefined}}><span style={{borderLeft:`4px solid ${color(c)}`}}><strong>{c.number} · {c.name}</strong><small>{c.date} · {c.status} · {members.length} Zeichenelement{members.length===1?'':'e'}</small></span><div><button type="button" aria-pressed={hiddenChanges.includes(visibilityKey(c))} onClick={()=>toggleChange(c)}>{hiddenChanges.includes(visibilityKey(c))?'Einblenden':'Ausblenden'}</button><button onClick={()=>setActiveGroup(groupId)}>{activeGroup===groupId?'Aktiv':'Weiterzeichnen'}</button><button onClick={()=>setEditing({...c})}>Angaben bearbeiten</button><button disabled={!activeGroup||activeGroup===groupId} onClick={()=>void mergeGroup(groupId)}>Mit aktiver Änderung verbinden</button><button onClick={()=>void deleteGroup(groupId)}>Löschen</button></div></div>})}{groups.length===0&&<p>Keine Änderungen für diese Auswahl.</p>}</div></aside></div>{editing&&<GuardedDialog value={editing} onDiscard={()=>setEditing(null)}>{requestClose=><form className="modal small" onSubmit={e=>{e.preventDefault();save()}}><div className="modal-head"><h2>Bestandsänderung</h2><button type="button" onClick={requestClose}>Schließen</button></div><label>Änderungsnummer<input value={editing.number} onChange={e=>setEditing({...editing,number:e.target.value})}/></label><label>Bezeichnung<input required value={editing.name} onChange={e=>setEditing({...editing,name:e.target.value})}/></label><label>Text auf dem Plan {editing.tool==='text'&&<input value={editing.text||''} onChange={e=>setEditing({...editing,text:e.target.value})}/>}</label><label>Beschreibung<textarea value={editing.description} onChange={e=>setEditing({...editing,description:e.target.value})}/></label><label>Datum<input type="date" value={editing.date} onChange={e=>setEditing({...editing,date:e.target.value})}/></label><div className="photo-assignment">
 <fieldset><legend>Bauwerke</legend>{sortedBuildings.map(building=><label key={building.id}>
  <input type="checkbox" checked={selectedBuildings.includes(building.id)} onChange={()=>{
   const ids=toggleId(selectedBuildings,building.id);
   updateScope(ids,ids.includes(building.id)?selectedParts:selectedParts.filter(id=>!parts.some(part=>part.id===id&&part.buildingId===building.id)));
  }}/>{building.name}
 </label>)}{!sortedBuildings.length&&<p>Keine Bauwerke vorhanden.</p>}</fieldset>
 <fieldset><legend>Bauteile</legend>{sortedBuildings.filter(building=>selectedBuildings.includes(building.id)).map(building=>{
  const list=availableParts.filter(part=>part.buildingId===building.id);
  return <div key={building.id}><strong>{building.name}</strong>{list.length?partOptions(list):<p>Keine Bauteile zugeordnet.</p>}</div>;
 })}
 {!!unassignedParts.length&&<div><strong>Ohne Bauwerk</strong>{partOptions(unassignedParts)}</div>}
 {!selectedBuildings.length&&!unassignedParts.length&&<p>Wähle ein Bauwerk, um dessen Bauteile anzuzeigen.</p>}</fieldset>
 </div><label>Status<select value={editing.status} onChange={e=>setEditing({...editing,status:e.target.value})}>{['Erfasst','In Prüfung','Freigegeben','Erledigt'].map(s=><option key={s}>{s}</option>)}</select></label><fieldset><legend>Kategorien</legend>{categories.map(c=><label key={c.id}><input type="checkbox" checked={editing.categoryIds.includes(c.id)} onChange={e=>setEditing({...editing,categoryIds:e.target.checked?[...editing.categoryIds,c.id]:editing.categoryIds.filter(id=>id!==c.id)})}/>{c.name}</label>)}</fieldset><div className="modal-actions"><button type="button" onClick={requestClose}>Abbrechen</button><button className="primary" type="submit">Speichern</button></div></form>}</GuardedDialog>}</div>
}
