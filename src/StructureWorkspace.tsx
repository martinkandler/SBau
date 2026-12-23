import {useLoadingIndicator,withLoading} from './LoadingIndicator';
import AreaHeading from './AreaHeading';
import {documentBuildingIds} from './documentLinks';
import GuardedDialog from './GuardedDialog';
import DocumentMedia from './DocumentMedia';
import BuildingEditor from './BuildingEditor';
import RelatedPlanList from './RelatedPlanList';
import {planBuildingIds,planPartIds,planLevels as levels,planNameOrder,relatedPlans} from './planLinks';
import {showError} from './dialogs';
import {effectiveCategories} from './categoryService';
import {confirmDialog,notify,requestText} from './dialogs';
import {useEffect,useState} from 'react';
import {ArrowLeft,Building2,ChevronRight,Plus,Pencil,Trash2,MapPinned,Layers,History,CheckCircle2,Search,Move,Shapes} from 'lucide-react';
import {db,DEFAULT_BUILDING_COLOR,uid,type Building,type Plan,type Part,type Category,type PlanArea,type PlanRevision} from './db';
const types=['Entwurfsplan','Ausführungsplan','Werkplan'];
const statuses=['In Bearbeitung','In Prüfung','Freigegeben','Nicht freigegeben'];
const shapes=['Kreis','Quadrat','Rechteck','Dreieck','Oval','Raute','Wolke'];
export type BuildingSelection={id:string;query:string};
type BuildingNavigation={selection:BuildingSelection;setSelection:(value:BuildingSelection)=>void;markers:PlanArea[];onOpenPart:(part:Part)=>void};
type Props={embedded?:boolean;buildingNavigation?:BuildingNavigation;projectId:string;plans:Plan[];parts:Part[];categories:Category[];onReload:()=>Promise<void>;tab:'buildings'|'plans'|'parts';onAsBuilt?:(planId:string)=>void;onOpenPlan?:(planId:string)=>void};
export default function StructureWorkspace({embedded,projectId,plans,parts,categories,onReload,tab,onOpenPlan,onAsBuilt,buildingNavigation}:Props){
 const [buildings,setBuildings]=useState<Building[]>([]),[revisions,setRevisions]=useState<PlanRevision[]>([]),[areas,setAreas]=useState<PlanArea[]>([]),[chosen,setChosen]=useState(''),[filter,setFilter]=useState('');
 const [planArchiveCategories,setPlanArchiveCategories]=useState<import('./db').AppCategory[]>([]);
 useEffect(()=>{void effectiveCategories('plan',projectId).then(setPlanArchiveCategories)},[projectId]);
 const [buildingDraft,setBuildingDraft]=useState<Building|null>(null),[partDraft,setPartDraft]=useState<Part|null>(null),[planDraft,setPlanDraft]=useState<Plan|null>(null);
 const [addOpen,setAddOpen]=useState(false);
 const [importDraft,setImportDraft]=useState<Plan|null>(null);
 const [importSaving,setImportSaving]=useState(false);
 useLoadingIndicator(importSaving);
 const [previewUrl,setPreviewUrl]=useState('');
 const previewFile=importDraft?.blob;
 useEffect(()=>{
  if(!previewFile){setPreviewUrl('');return}
  const url=URL.createObjectURL(previewFile);
  setPreviewUrl(url);
  return()=>URL.revokeObjectURL(url);
 },[previewFile]);
 const [groupBy,setGroupBy]=useState<'level'|'building'|'part'>('level');
 const refresh=async()=>{const [b,r,a]=await Promise.all([db.buildings.where('projectId').equals(projectId).toArray(),db.planRevisions.where('projectId').equals(projectId).toArray(),db.planAreas.where('projectId').equals(projectId).toArray()]);setBuildings(b.sort((x,y)=>x.shortName.localeCompare(y.shortName,'de',{numeric:true})));setRevisions(r);setAreas(a)};
 useEffect(()=>{void refresh()},[projectId]);
 const deleteBuilding=async(b:Building)=>{if(parts.some(p=>p.buildingId===b.id)||plans.some(p=>planBuildingIds(p,parts).includes(b.id))
  ||await db.documents.where('projectId').equals(projectId).filter(document=>documentBuildingIds(document).includes(b.id)).first()){
   showError('Dem Bauwerk sind Bauteile, Pläne oder Nachweise zugeordnet. Bitte zuerst umordnen.');
   return;
  }
  if(!(await confirmDialog(`Bauwerk „${b.name}“ löschen?`)))return;
  await db.buildings.delete(b.id);
  buildingNavigation?.setSelection({id:'',query:''});
  await refresh();await onReload();
 };
 const savePart=async()=>{if(!partDraft?.name.trim()||!partDraft.buildingId){showError('Bezeichnung und Bauwerk erforderlich');return}if(!(partDraft.shortName||'').trim()||!/^.{1,5}$/.test(partDraft.shortName!.trim())){showError('Kurzbezeichnung mit 1 bis 5 Zeichen erforderlich');return}await db.parts.put({...partDraft,name:partDraft.name.trim(),shortName:partDraft.shortName!.trim(),building:buildings.find(b=>b.id===partDraft.buildingId)?.name||''});setPartDraft(null);await onReload();};
 const savePlan=async()=>{if(!planDraft?.name.trim())return showError('Planbezeichnung erforderlich');await db.plans.put(planDraft);setPlanDraft(null);await onReload();};
 const selectPlanFile=(file:File)=>{
  const mime=/\.pdf$/i.test(file.name)?'application/pdf':file.type;
  if(mime!=='application/pdf'&&!mime.startsWith('image/')){
   showError('Bitte eine PDF- oder Bilddatei auswählen.');return;
  }
  setImportDraft({
   id:uid(),projectId,name:file.name.replace(/\.[^.]+$/,''),number:'',revision:'A',
   date:new Date().toLocaleDateString('sv-SE'),description:'',mime,blob:file,created:Date.now(),
   level:'overview',buildingIds:[],partIds:[],type:'Ausführungsplan',status:'In Bearbeitung'
  });
 };
 const addPlan=async()=>{
  if(!importDraft||importSaving)return;
  const name=importDraft.name.trim(),revision=importDraft.revision.trim();
  if(!name||!revision){showError('Planbezeichnung und Revision sind erforderlich.');return}
  const buildingIds=(importDraft.buildingIds||[]).filter(id=>buildings.some(building=>building.id===id));
  const partIds=(importDraft.partIds||[]).filter(id=>parts.some(part=>part.id===id&&buildingIds.includes(part.buildingId||'')));
  const plan={...importDraft,name,revision,number:importDraft.number.trim(),buildingIds,partIds,status:importDraft.status||statuses[0],created:Date.now()};
  setImportSaving(true);
  try{
   await db.transaction('rw',db.plans,db.planRevisions,async()=>{
    await db.plans.add(plan);
    await db.planRevisions.add({
     id:uid(),projectId,planId:plan.id,revision:plan.revision,date:plan.date,status:plan.status,
     blob:plan.blob,mime:plan.mime,created:plan.created
    });
   });
   setChosen(plan.id);setImportDraft(null);setAddOpen(false);
   await onReload();await refresh();
  }catch(error){showError('Plan konnte nicht hinzugefügt werden: '+String(error))}
  finally{setImportSaving(false)}
 };
 const replacePlan=async(plan:Plan,file:File)=>{const rev=await requestText('Neue Planrevision','Revisionskennung',plan.revision==='A'?'B':'');if(!rev?.trim())return;if(revisions.some(r=>r.planId===plan.id&&r.revision===rev.trim()))return showError('Revisionskennung existiert bereits');const item:PlanRevision={id:uid(),projectId,planId:plan.id,revision:rev.trim(),date:new Date().toISOString().slice(0,10),status:'In Bearbeitung',blob:file,mime:file.type||plan.mime,created:Date.now()};await withLoading(()=>db.transaction('rw',db.planRevisions,db.plans,async()=>{await db.planRevisions.add(item);await db.plans.update(plan.id,{revision:item.revision,date:item.date,status:item.status,blob:item.blob,mime:item.mime})}));await onReload();await refresh();notify('Neue Revision gespeichert. Markierungen bleiben erhalten und können im Plan angepasst werden.')};
 const restore=async(plan:Plan,rev:PlanRevision)=>{if(!(await confirmDialog(`Revision ${rev.revision} wieder als aktuelle Fassung verwenden?`,{confirmLabel:'Wiederherstellen',danger:false})))return;await db.plans.update(plan.id,{revision:rev.revision,date:rev.date,status:rev.status,blob:rev.blob,mime:rev.mime});await onReload()};
 const deletePlan=async(plan:Plan)=>{if(!(await confirmDialog(`Plan „${plan.name}“ mit allen Revisionen und Flächenmarkierungen endgültig löschen?`)))return;await db.transaction('rw',db.plans,db.planRevisions,db.planAreas,async()=>{await db.planRevisions.where('planId').equals(plan.id).delete();await db.planAreas.where('planId').equals(plan.id).delete();await db.plans.delete(plan.id)});setChosen('');await onReload();await refresh();notify('Plan gelöscht. Bauteilzuordnungen zu diesem Plan müssen ggf. neu gesetzt werden.')};
 const toggle=(ids:string[],id:string)=>ids.includes(id)?ids.filter(item=>item!==id):[...ids,id];
 const byName=<T extends {name:string}>(a:T,b:T)=>a.name.localeCompare(b.name,'de',{numeric:true,sensitivity:'base'});
 const sortedBuildings=[...buildings].sort(byName);
 const assignments=(buildingIds:string[],partIds:string[],change:(buildingIds:string[],partIds:string[])=>void)=><div className="plan-assignments">
  <fieldset><legend>Bauwerke</legend>{sortedBuildings.map(building=><label key={building.id}>
   <input type="checkbox" checked={buildingIds.includes(building.id)} onChange={()=>{
    const ids=toggle(buildingIds,building.id);
    change(ids,partIds.filter(id=>!parts.some(part=>part.id===id&&part.buildingId===building.id&&!ids.includes(building.id))));
   }}/>{building.name}</label>)}</fieldset>
  <fieldset><legend>Bauteile</legend>
   {!buildingIds.length&&<p>Wähle ein Bauwerk, um dessen Bauteile anzuzeigen.</p>}
   {sortedBuildings.filter(building=>buildingIds.includes(building.id)).map(building=>{
    const available=parts.filter(part=>part.buildingId===building.id).sort(byName);
    return <div key={building.id}><strong>{building.name}</strong>
     {available.map(part=><label key={part.id}><input type="checkbox" checked={partIds.includes(part.id)}
      onChange={()=>change(buildingIds,toggle(partIds,part.id))}/>{[part.shortName,part.name].filter(Boolean).join(' · ')}</label>)}
     {!available.length&&<p>Keine Bauteile zugeordnet.</p>}
    </div>;
   })}
  </fieldset>
 </div>;
 const sortedPlans=[...plans].sort((a,b)=>a.name.localeCompare(b.name,'de',{numeric:true,sensitivity:'base'}));
 const planGroups=groupBy==='level'?levels.map(([id,name])=>({id,name,plans:sortedPlans.filter(p=>(p.level||'overview')===id)})):
  (groupBy==='building'?buildings:parts.slice().sort((a,b)=>a.name.localeCompare(b.name,'de')))
   .map(entity=>({id:entity.id,name:entity.name,plans:sortedPlans.filter(p=>(groupBy==='building'?planBuildingIds(p,parts):planPartIds(p)).includes(entity.id))}))
   .filter(group=>group.plans.length);
 if(groupBy!=='level'){
  const assigned=new Set(planGroups.flatMap(group=>group.plans.map(p=>p.id)));
  const unassigned=sortedPlans.filter(p=>!assigned.has(p.id));
  if(unassigned.length)planGroups.push({id:'unassigned',name:'Ohne Zuordnung',plans:unassigned});
 }
 const active=plans.find(p=>p.id===chosen)||plans[0];
 const pickedBuilding=buildings.find(item=>item.id===buildingNavigation?.selection.id);
 const buildingParts=pickedBuilding?parts.filter(item=>item.buildingId===pickedBuilding.id).sort(planNameOrder):[];
 const buildingQuery=buildingNavigation?.selection.query.trim().toLocaleLowerCase('de')||'';
 const shownParts=buildingParts.filter(part=>[part.name,part.shortName,part.number].some(text=>text?.toLocaleLowerCase('de').includes(buildingQuery)));
 return <section className={embedded?'structure embedded-structure':'section structure'}>{!embedded&&<div className="parts-heading"><div><AreaHeading area={tab==='buildings'?'Bauwerke':tab==='parts'?'Bauteile':'Planverwaltung'}/><p>Projektstruktur, eindeutige Zuordnung und nachvollziehbare Planrevisionen.</p></div></div>}
 {tab==='buildings'&&(pickedBuilding&&buildingNavigation&&onOpenPlan?<article className="structure-detail building-detail">
  <header className="building-detail-header">
   <div className="building-detail-toolbar">
    <button type="button" onClick={()=>buildingNavigation.setSelection({id:'',query:''})}>
     <ArrowLeft size={15} aria-hidden="true"/> {embedded?'Zurück zur Bauteilakte':'Alle Bauwerke'}
    </button>
    <div className="building-detail-actions">
     <button type="button" onClick={()=>setBuildingDraft({...pickedBuilding})}><Pencil size={15} aria-hidden="true"/> Bearbeiten</button>
     <button type="button" className="danger" onClick={()=>void deleteBuilding(pickedBuilding)}><Trash2 size={15} aria-hidden="true"/> Löschen</button>
    </div>
   </div>
   <h2>{pickedBuilding.name}</h2>
   <dl className="building-detail-meta">
    {pickedBuilding.shortName&&<div><dt>Kurzbezeichnung</dt><dd>{pickedBuilding.shortName}</dd></div>}
    <div><dt>Planfarbe</dt><dd className="building-detail-color">
     <span aria-hidden="true" style={{background:pickedBuilding.color||DEFAULT_BUILDING_COLOR}}/>{pickedBuilding.color||DEFAULT_BUILDING_COLOR}
    </dd></div>
   </dl>
   {pickedBuilding.description?.trim()&&<p className="building-detail-description">{pickedBuilding.description}</p>}
  </header>
  <div className="building-detail-sections">
   <section aria-label="Bauteile des Bauwerks">
    <h3>Bauteile ({buildingParts.length})</h3>
    {!!buildingParts.length&&<input type="search" aria-label="Bauteile des Bauwerks suchen" placeholder="Name oder Kurzbezeichnung …"
     value={buildingNavigation.selection.query} onChange={event=>buildingNavigation.setSelection({id:pickedBuilding.id,query:event.target.value})}/>}
    <div className="related-plan-items">
     {shownParts.map(part=><button type="button" className="plan-list-item building-part-item" key={part.id} onClick={()=>buildingNavigation.onOpenPart(part)}>
      <span>{part.name}</span><small>{part.shortName||part.number}</small><ChevronRight size={15} aria-hidden="true"/>
     </button>)}
    </div>
    {!shownParts.length&&<p>{buildingParts.length?'Keine passenden Bauteile.':'Keine Bauteile zugeordnet.'}</p>}
   </section>
   <section aria-label="Pläne des Bauwerks"><h3>Pläne</h3>
    <RelatedPlanList entries={relatedPlans({type:'building',id:pickedBuilding.id},plans,parts,buildingNavigation.markers)} onOpen={onOpenPlan}/>
   </section>
  </div>
 </article>:embedded?null:<>
  <div className="structure-actions"><button className="primary" onClick={()=>setBuildingDraft({id:uid(),projectId,name:'',shortName:'',description:'',created:Date.now(),color:DEFAULT_BUILDING_COLOR})}><Plus size={16}/> Bauwerk hinzufügen</button></div>
  {sortedBuildings.length?<div className="structure-grid building-grid">{sortedBuildings.map(building=>{
   const partCount=parts.filter(part=>part.buildingId===building.id).length;
   return <button key={building.id} type="button" className="structure-card building-card-open" aria-label={'Bauwerksdetails '+building.name}
    onClick={()=>buildingNavigation?.setSelection({id:building.id,query:''})}>
    <span className="building-card-meta">
     <Building2 size={18} aria-hidden="true"/><strong>{building.shortName}</strong>
     <small>{partCount} {partCount===1?'Bauteil':'Bauteile'}</small>
    </span>
    <span className="building-card-name"><strong>{building.name}</strong><ChevronRight size={17} aria-hidden="true"/></span>
    {building.description?.trim()&&<span className="building-card-description">{building.description}</span>}
   </button>;
  })}</div>:<p>Lege zuerst ein Bauwerk an. Anschließend können Bauteile und Pläne zugeordnet werden.</p>}
 </>)}
 {tab==='parts'&&<><div className="structure-actions"><button className="primary" onClick={()=>setPartDraft({id:uid(),projectId,planId:'',name:'',shortName:'',buildingId:buildings[0]?.id||'',categoryId:categories[0]?.id||'',description:'',x:0.5,y:0.5,pinShape:'Kreis',pinOpacity:100})}><Plus size={16}/> Bauteil anlegen</button><label><Search size={16}/><input placeholder="Bauteile suchen" value={filter} onChange={e=>setFilter(e.target.value)}/></label></div><div className="structure-grid">{parts.filter(p=>(p.name+' '+p.shortName).toLowerCase().includes(filter.toLowerCase())).map(p=><div className="structure-card" key={p.id}><div className="structure-card-title"><Shapes size={18}/><strong>{p.shortName||p.number||'–'}</strong></div><h3>{p.name}</h3><p>{buildings.find(b=>b.id===p.buildingId)?.name||'Keinem Bauwerk zugeordnet'}</p><p>{categories.find(c=>c.id===p.categoryId)?.name||'Ohne Kategorie'}</p><button onClick={()=>setPartDraft({...p,shortName:p.shortName||p.number?.slice(0,5)||''})}><Pencil size={15}/> Bearbeiten</button><button className="danger" onClick={async()=>{if(!(await confirmDialog('Bauteil löschen? Verknüpfte Nachweise müssen anschließend neu zugeordnet werden.')))return;await db.parts.delete(p.id);await onReload()}}><Trash2 size={15}/> Löschen</button></div>)}</div></>}
 {tab==='plans'&&<><div className="structure-actions"><button className="primary" onClick={()=>{setAddOpen(true)}}><Plus size={16}/> Plan hinzufügen</button><label>Ansicht<select value={groupBy} onChange={e=>setGroupBy(e.target.value as typeof groupBy)}><option value="level">Alle Pläne</option><option value="building">Nach Bauwerk</option><option value="part">Nach Bauteil</option></select></label></div>{addOpen&&<GuardedDialog value={importDraft} disabled={importSaving} onDiscard={()=>{setImportDraft(null);setAddOpen(false)}}>{requestClose=>
  <form className="modal plan-import" role="dialog" aria-modal="true" aria-labelledby="plan-import-title" onSubmit={event=>{event.preventDefault();void addPlan()}}>
   <h2 id="plan-import-title">Plan hinzufügen</h2>
   {!importDraft?<label className="plan-import-file">Plandatei auswählen
    <input type="file" accept=".pdf,image/*" onChange={event=>{const file=event.target.files?.[0];if(file)selectPlanFile(file);event.target.value=''}}/>
   </label>:<div className="plan-import-layout">
    <section className="plan-import-section">
     <h3>Dateivorschau</h3>
     <p className="plan-import-filename">{(importDraft.blob as File).name}</p>
     <DocumentMedia url={previewUrl} mime={importDraft.mime} name={importDraft.name}/>
     <a href={previewUrl} target="_blank" rel="noopener noreferrer">Datei separat öffnen</a>
    </section>
    <div className="plan-import-fields">
     <section className="plan-import-section">
      <h3>Ebene und Zuordnung</h3>
      <label>Planebene<select value={importDraft.level} onChange={event=>setImportDraft({...importDraft,level:event.target.value as Plan['level']})}>
       {levels.map(([id,name])=><option key={id} value={id}>{name}</option>)}
      </select></label>
      {assignments(importDraft.buildingIds||[],importDraft.partIds||[],(buildingIds,partIds)=>setImportDraft({...importDraft,buildingIds,partIds}))}
     </section>
     <section className="plan-import-section">
      <h3>Planattribute</h3>
      <div className="form-grid">
       <label className="wide">Bezeichnung<input required value={importDraft.name} onChange={event=>setImportDraft({...importDraft,name:event.target.value})}/></label>
       <label>Plannummer<input value={importDraft.number} onChange={event=>setImportDraft({...importDraft,number:event.target.value})}/></label>
       <label>Revision<input required value={importDraft.revision} onChange={event=>setImportDraft({...importDraft,revision:event.target.value})}/></label>
       <label>Plandatum<input type="date" value={importDraft.date} onChange={event=>setImportDraft({...importDraft,date:event.target.value})}/></label>
       <label>Plantyp<select value={importDraft.type} onChange={event=>setImportDraft({...importDraft,type:event.target.value})}>{types.map(type=><option key={type}>{type}</option>)}</select></label>
       <label>Prüfstatus<select value={importDraft.status} onChange={event=>setImportDraft({...importDraft,status:event.target.value})}>{statuses.map(status=><option key={status}>{status}</option>)}</select></label>
       <label>Plan-Ablagekategorie<select value={importDraft.archiveCategoryId||''} onChange={event=>setImportDraft({...importDraft,archiveCategoryId:event.target.value})}>
        <option value="">Ohne Ablagekategorie</option>
        {planArchiveCategories.map(category=><option key={category.id} value={category.id}>{category.code||''} {category.name}</option>)}
       </select></label>
       <label className="wide">Beschreibung<textarea value={importDraft.description} onChange={event=>setImportDraft({...importDraft,description:event.target.value})}/></label>
      </div>
     </section>
    </div>
   </div>}
   <div className="modal-actions"><button type="button" disabled={importSaving} onClick={requestClose}>Abbrechen</button>
    {importDraft&&<button type="submit" className="primary" disabled={importSaving}>{importSaving?'Wird hinzugefügt …':'Hinzufügen'}</button>}
   </div>
  </form>
 }</GuardedDialog>}<div className="structure-layout"><aside className="structure-tree">{planGroups.map(({id,name,plans:groupPlans})=><details className="plan-list-group" key={groupBy+id} open><summary><Layers size={16}/> {name} ({groupPlans.length})</summary>{groupPlans.map(p=><button type="button" key={p.id} className="plan-list-item" aria-pressed={active?.id===p.id} onClick={()=>setChosen(p.id)}><span className="plan-status-dot" data-status={p.status} title={p.status||'In Bearbeitung'} aria-label={p.status||'In Bearbeitung'}/><span>{p.name}</span><small>{p.revision&&'Index '+p.revision}</small></button>)}</details>)}</aside><div className="structure-detail">{active?<><h2>{active.name}</h2><p>{active.number||'Ohne Plannummer'} · Revision {active.revision||'–'} · {active.status||'In Bearbeitung'}</p><div className="plan-detail-actions"><button onClick={()=>setPlanDraft({...active})}><Pencil size={16}/> Planattribute bearbeiten</button><label className="tool"><History size={16}/> Neue Revision<input hidden type="file" accept=".pdf,image/*" onChange={e=>{const f=e.target.files?.[0];if(f)void replacePlan(active,f);e.target.value=''}}/></label><button className="primary" type="button" onClick={()=>onOpenPlan?.(active.id)}><MapPinned size={16}/> Plan öffnen</button><button type="button" onClick={()=>onAsBuilt?.(active.id)}><Pencil size={16}/> In Bestandsplanung öffnen</button><button className="danger" onClick={()=>void deletePlan(active)}><Trash2 size={16}/> Plan löschen</button></div><dl><dt>Bauwerke</dt><dd>{buildings.filter(b=>planBuildingIds(active,parts).includes(b.id)).map(b=>b.name).join(", ")||"–"}</dd><dt>Bauteile</dt><dd>{parts.filter(p=>planPartIds(active).includes(p.id)).map(p=>p.name).join(", ")||"–"}</dd></dl><h3>Revisionshistorie</h3>{revisions.filter(r=>r.planId===active.id).sort((a,b)=>b.created-a.created).map(r=><div className="revision-row" key={r.id}><span>{r.revision} · {r.date} · {r.status}</span><button onClick={()=>restore(active,r)}><CheckCircle2 size={15}/> Aktivieren</button></div>)}<p><Move size={15}/> Bestehende Pins und Polygone bleiben bei Planrevisionen erhalten. Positionen bei Bedarf im Plan neu ausrichten.</p><p>{areas.filter(a=>a.planId===active.id).length} Flächenmarkierungen zugeordnet</p></>:<p>Bitte einen Plan hinzufügen.</p>}</div></div></>}
 {buildingDraft&&<BuildingEditor building={buildingDraft} onClose={()=>setBuildingDraft(null)} onSaved={async()=>{await refresh();await onReload()}}/>}
 {partDraft&&<GuardedDialog value={partDraft} onDiscard={()=>setPartDraft(null)}>{requestClose=><form className="modal small" onSubmit={e=>{e.preventDefault();void savePart()}}><h2>Bauteil bearbeiten</h2><label>Bezeichnung<input required value={partDraft.name} onChange={e=>setPartDraft({...partDraft,name:e.target.value})}/></label><label>Kurzbezeichnung (1–5 Zeichen)<input required maxLength={5} value={partDraft.shortName||''} onChange={e=>setPartDraft({...partDraft,shortName:e.target.value})}/></label><label>Bauwerk<select required value={partDraft.buildingId||''} onChange={e=>setPartDraft({...partDraft,buildingId:e.target.value})}><option value="">Bauwerk wählen</option>{buildings.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label><label>Kategorie<select value={partDraft.categoryId} onChange={e=>setPartDraft({...partDraft,categoryId:e.target.value})}>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Pinform<select value={partDraft.pinShape||'Kreis'} onChange={e=>setPartDraft({...partDraft,pinShape:e.target.value})}>{shapes.map(s=><option key={s}>{s}</option>)}</select></label><label>Deckkraft ({partDraft.pinOpacity??100}%)<input type="range" min="10" max="100" step="5" value={partDraft.pinOpacity??100} onChange={e=>setPartDraft({...partDraft,pinOpacity:Number(e.target.value)})}/></label><label>Beschreibung<textarea value={partDraft.description} onChange={e=>setPartDraft({...partDraft,description:e.target.value})}/></label><div className="modal-actions"><button type="button" onClick={requestClose}>Abbrechen</button><button className="primary">Speichern</button></div></form>}</GuardedDialog>}
 {planDraft&&<GuardedDialog value={planDraft} onDiscard={()=>setPlanDraft(null)}>{requestClose=><form className="modal small" onSubmit={e=>{e.preventDefault();void savePlan()}}><h2>Plan bearbeiten</h2><label>Bezeichnung<input required value={planDraft.name} onChange={e=>setPlanDraft({...planDraft,name:e.target.value})}/></label><label>Plan-Ablagekategorie<select value={planDraft.archiveCategoryId||''} onChange={e=>setPlanDraft({...planDraft,archiveCategoryId:e.target.value})}><option value="">Noch nicht zugeordnet</option>{planArchiveCategories.map(c=><option key={c.id} value={c.id}>{c.code||''} {c.name}</option>)}</select></label><label>Plannummer<input value={planDraft.number} onChange={e=>setPlanDraft({...planDraft,number:e.target.value})}/></label><label>Ebene<select value={planDraft.level||'overview'} onChange={e=>setPlanDraft({...planDraft,level:e.target.value as Plan['level']})}>{levels.map(([id,name])=><option value={id} key={id}>{name}</option>)}</select></label><label>Plantyp<select value={planDraft.type||'Ausführungsplan'} onChange={e=>setPlanDraft({...planDraft,type:e.target.value})}>{types.map(t=><option key={t}>{t}</option>)}</select></label><label>Prüfstatus<select value={planDraft.status||'In Bearbeitung'} onChange={e=>setPlanDraft({...planDraft,status:e.target.value})}>{statuses.map(t=><option key={t}>{t}</option>)}</select></label> {assignments(planBuildingIds(planDraft,parts),planPartIds(planDraft),(buildingIds,partIds)=>
 setPlanDraft({...planDraft,buildingId:undefined,partId:undefined,buildingIds,partIds}))}<label>Beschreibung<textarea value={planDraft.description} onChange={e=>setPlanDraft({...planDraft,description:e.target.value})}/></label><div className="modal-actions"><button type="button" onClick={requestClose}>Abbrechen</button><button className="primary">Speichern</button></div></form>}</GuardedDialog>}
 </section>
}
