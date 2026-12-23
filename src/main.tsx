import BuildingEditor from './BuildingEditor';
import {DEFAULT_BUILDING_COLOR} from './db';
import RelatedPlanList from './RelatedPlanList';
import {planLevels,planNameOrder,relatedPlans,type PlanSubject} from './planLinks';
import ProjectTrash from './ProjectTrash';
import {liveQuery} from 'dexie';
import type {PlanArea} from './db';
import LoadingIndicator,{withLoading} from './LoadingIndicator';
import {groupParts} from './partGroups';
import ProjectSyncBadge from './ProjectSyncBadge';
import {startMicrosoftSignIn} from './syncOneDrive';
import ProjectSyncControls from './ProjectSyncControls';
import AreaHeading,{AreaIcon} from './AreaHeading';
import GuardedDialog from './GuardedDialog';
import ProjectCoverField from './ProjectCoverField';
import {exportProjectBackup,readProjectBackup,restoreProjectBackup} from './projectBackup';
import {downloadBlob,projectExportName} from './pdfExport';
import {APP_VERSION} from './appVersion';
import CategorySettings from './CategorySettings';
import {effectiveCategories} from './categoryService';
import {DialogHost,confirmDialog,notify,showError} from './dialogs';
import GuidedTour,{resetTourProgress} from './GuidedTour';
import Dashboard from './Dashboard';
import {ensureDemoProject,resetDemoProject,DEMO_ID} from './demoProject';
import DocumentKindSettings from './DocumentKindSettings';
import StructureWorkspace,{type BuildingSelection} from './StructureWorkspace';
import DocumentationExport from './DocumentationExport';
import ProgramInfo from './ProgramInfo';
import {BookOpen} from 'lucide-react';
import AccountingWorkspace,{type AccountingStart} from './AccountingWorkspace';
import DocumentationOverview from './DocumentationOverview';
import PartDossier from './PartDossier';
import AsBuiltWorkspace from './AsBuiltWorkspace';
import DocumentWorkspace from './DocumentWorkspace';
import PhotoWorkspace from './PhotoWorkspace';
import PlanViewer,{type PlanViewport} from './PlanViewer';
import React,{useEffect,useState} from 'react';import{createRoot}from'react-dom/client';import{ArrowLeft,ChevronDown,Plus,Settings,Search,FolderOpen,Trash2,Pencil,Download,Map as MapIcon,Layers,HardHat,RotateCcw,X}from'lucide-react';import{db,uid,saveProject,type Project,type Plan,type Part,type Category,type Photo,type ConstructionDocument,type Building}from'./db';import './style.css';
const empty=():Project=>({id:uid(),name:'',costCenter:'',contract:'',client:'',contractor:'Sächsische Bau GmbH',description:'',location:'',start:'',end:'',contact:'',notes:'',updated:Date.now()});const fields:[keyof Project,string][]=[['name','Projektbezeichnung *'],['shortName','Projektkurzbezeichnung'],['costCenter','Kostenstelle'],['contract','Vertragsnummer'],['client','Bauherr / Auftraggeber'],['contractor','Auftragnehmer'],['location','Bauort'],['start','Projektbeginn'],['end','Geplantes Projektende'],['contact','Ansprechpartner'],['description','Projektbeschreibung'],['notes','Bemerkungen']];type AreaGroup={title:string;items:{id:string;label:string}[]};
const areaGroups:AreaGroup[]=[
{title:'Projekt',items:[{id:'Dashboard',label:'Dashboard'}]},
{title:'Pläne und Bauteile',items:[{id:'Übersichtspläne',label:'Planviewer'},{id:'Planverwaltung',label:'Planverwaltung'},{id:'Bestandsplanung',label:'Bestandsplanung'},{id:'Bauteile',label:'Bauwerke & Bauteile'}]},
{title:'Dokumentation',items:[{id:'Fotodokumentation',label:'Fotodokumentation'},{id:'Qualitätsnachweise',label:'Qualitätsnachweise'},{id:'Nachweisübersicht',label:'Nachweisübersicht'},{id:'Gesamtdokumentation',label:'Gesamtdokumentation'}]},
{title:'Vertrag und Abrechnung',items:[{id:'Leistungsverzeichnis',label:'Leistungsverzeichnis'},{id:'Abrechnung',label:'Abrechnung'}]},
{title:'Verwaltung',items:[{id:'Einstellungen',label:'Projekteinstellungen'}]}
];
const areaLabel=(id:string)=>areaGroups.flatMap(g=>g.items).find(i=>i.id===id)?.label||id;
function App(){const[tourActive,setTourActive]=useState(false),[demoBusy,setDemoBusy]=useState(false),[projects,setProjects]=useState<Project[]>([]),[current,setCurrent]=useState<string|null>(null),[area,setArea]=useState('Dashboard'),[menu,setMenu]=useState(''),[edit,setEdit]=useState<Project|null>(null),[coverBusy,setCoverBusy]=useState(false),[query,setQuery]=useState(''),[theme,setTheme]=useState(()=>{const saved=localStorage.getItem('sb-theme');return saved==='light'||saved==='dark'||saved==='auto'?saved:'auto'}),[plans,setPlans]=useState<Plan[]>([]),[planId,setPlanId]=useState(''),[parts,setParts]=useState<Part[]>([]),[categories,setCategories]=useState<Category[]>([]),[partDraft,setPartDraft]=useState<Part|null>(null),[max,setMax]=useState(false),[focused,setFocused]=useState<Part|null>(null),[partEdit,setPartEdit]=useState<Part|null>(null),[partSearch,setPartSearch]=useState(''),[partCategory,setPartCategory]=useState(''),[photos,setPhotos]=useState<Photo[]>([]),[documents,setDocuments]=useState<ConstructionDocument[]>([]),[buildings,setBuildings]=useState<Building[]>([]);const [trashOpen,setTrashOpen]=useState(false);const [trashedProjects,setTrashedProjects]=useState<Project[]>([]);const [accountingStart,setAccountingStart]=useState<AccountingStart|null>(null);
const [projectMarkers,setProjectMarkers]=useState<PlanArea[]>([]);
useEffect(()=>{
 setProjectMarkers([]);
 if(!current)return;
 const subscription=liveQuery(()=>db.planAreas.where('projectId').equals(current).toArray()).subscribe({
  next:setProjectMarkers,error:error=>showError(String(error))
 });
 return()=>subscription.unsubscribe();
},[current]);
const [planFocus,setPlanFocus]=useState<Part|null>(null);
const planViewports=React.useRef(new Map<string,PlanViewport>());
const [inlineBuilding,setInlineBuilding]=useState<BuildingSelection>({id:'',query:''});
const [newBuilding,setNewBuilding]=useState<Building|null>(null);
const [collapsed,setCollapsed]=useState<string[]>([]);
useEffect(()=>{setInlineBuilding({id:'',query:''});setCollapsed([]);setNewBuilding(null)},[current,area]);
const [buildingSelection,setBuildingSelection]=useState<BuildingSelection>({id:'',query:''});
const [planSubject,setPlanSubject]=useState<PlanSubject|null>(null);
const [planTrail,setPlanTrail]=useState<{id:string;viewport?:PlanViewport;subject:PlanSubject|null}[]>([]);
useEffect(()=>{
 setBuildingSelection({id:'',query:''});setPlanSubject(null);setPlanTrail([]);
},[current]);
const recentPlan=React.useRef(new Map<string,string>());
const rememberPlanViewport=React.useCallback((viewport:PlanViewport)=>{
 if(!current||!planId)return;
 planViewports.current.set(planId,viewport);
 recentPlan.current.set(current,planId);
},[current,planId]);
const clearPlanFocus=React.useCallback(()=>setPlanFocus(null),[]);
const [toolbarHost,setToolbarHost]=useState<HTMLDivElement|null>(null);
const [syncPanel,setSyncPanel]=useState<HTMLDivElement|null>(null);
const [recentTarget,setRecentTarget]=useState<{kind:'photo'|'doc';id:string}|null>(null);
useEffect(()=>{if(recentTarget)setRecentTarget(null)},[recentTarget]);
const [syncRevision,setSyncRevision]=useState(0);
const backStack=React.useRef<string[]>([]);const lastArea=React.useRef(area);useEffect(()=>{if(current&&lastArea.current!==area){backStack.current.push(lastArea.current);lastArea.current=area}},[area,current]);useEffect(()=>{if(!current){backStack.current=[];lastArea.current='Dashboard';setAccountingStart(null);setPlanFocus(null);setTourActive(false)}},[current]);const startTour=async(reset=false)=>{setDemoBusy(true);try{if(!reset&&(await db.projects.get(DEMO_ID))?.deleted){notify('Stelle das Musterprojekt zuerst im Papierkorb wieder her.');return}const id=reset?await resetDemoProject():await ensureDemoProject();await refresh();if(reset)resetTourProgress();setCurrent(id);setArea('Dashboard');setTourActive(true)}catch(e){showError('Musterprojekt konnte nicht geladen werden: '+String(e))}finally{setDemoBusy(false)}};const openDemo=async()=>{setDemoBusy(true);try{if((await db.projects.get(DEMO_ID))?.deleted){notify('Stelle das Musterprojekt zuerst im Papierkorb wieder her.');return}const id=await ensureDemoProject();await refresh();setCurrent(id);setArea('Dashboard')}catch(e){showError('Musterprojekt konnte nicht geladen werden: '+String(e))}finally{setDemoBusy(false)}};const project=projects.find(p=>p.id===current);const plan=plans.find(p=>p.id===planId);const refresh=async()=>{
 const rows=(await db.projects.toArray()).sort((a,b)=>b.updated-a.updated);
 setProjects(rows.filter(project=>!project.deleted));
 setTrashedProjects(rows.filter(project=>project.deleted));
};useEffect(()=>{refresh()},[]);useEffect(()=>{if(!current){setPlans([]);setParts([]);setCategories([]);setPhotos([]);setDocuments([]);setBuildings([]);setPlanId('');setFocused(null);return}Promise.all([db.plans.where('projectId').equals(current).toArray(),db.parts.where('projectId').equals(current).toArray(),effectiveCategories('component',current),db.photos.where('projectId').equals(current).toArray(),db.documents.where('projectId').equals(current).toArray(),db.buildings.where('projectId').equals(current).toArray()]).then(([p,t,c,ph,docs,b])=>{setBuildings(b);setDocuments(docs);setPlans(p);setParts(t);setCategories(c.map(x=>({id:x.id,projectId:current!,name:x.name,color:x.color||'#89939e',order:x.sortOrder})));setPhotos(ph);setPlanId(old=>p.some(x=>x.id===old)?old:p[0]?.id||'')})},[current,syncRevision]);useEffect(()=>{localStorage.setItem('sb-theme',theme);document.documentElement.dataset.theme=theme;document.documentElement.style.colorScheme=theme==='auto'?'light dark':theme},[theme]);const[demoOpen,setDemoOpen]=useState(false);useEffect(()=>{if(!max)return;const h=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!e.defaultPrevented&&!planSubject&&!document.querySelector('[role=alertdialog]'))setMax(false)};document.addEventListener('keydown',h);return()=>document.removeEventListener('keydown',h)},[max,planSubject]);useEffect(()=>{if(menu!=='projects'&&menu!=='areas'&&menu!=='settings')return;const onDown=(e:PointerEvent)=>{const t=e.target as Element|null;if(t&&t.closest('.dropdown,.menus,.topright'))return;setMenu('')};const onKey=(e:KeyboardEvent)=>{if(e.key!=='Escape')return;(document.querySelector('.menus button[aria-expanded="true"],.topright button') as HTMLElement|null)?.focus();setMenu('')};document.addEventListener('pointerdown',onDown);document.addEventListener('keydown',onKey);return()=>{document.removeEventListener('pointerdown',onDown);document.removeEventListener('keydown',onKey)}},[menu]);const onProjectSynced=async(id:string)=>{
 await refresh();
 if(!current){setCurrent(id);setArea('Dashboard');setFocused(null);setPlanFocus(null)}
 setSyncRevision(value=>value+1);
};
const reloadStructure=async()=>{if(!current)return;const [p,t,b]=await Promise.all([db.plans.where('projectId').equals(current).toArray(),db.parts.where('projectId').equals(current).toArray(),db.buildings.where('projectId').equals(current).toArray()]);setPlans(p);setParts(t);setBuildings(b)};const update=async(p:Project)=>{await saveProject({...p,updated:Date.now()},!projects.some(x=>x.id===p.id));setEdit(null);await refresh()};const remove=async()=>{if(!project||!(await confirmDialog(`„${project.name}“ in den Papierkorb verschieben?`,{confirmLabel:'In Papierkorb',danger:false})))return;await db.projects.update(project.id,{deleted:true});setCurrent(null);refresh()};const refreshParts=async()=>setParts(await db.parts.where('projectId').equals(current!).toArray());const savePartEdit=async()=>{if(!partEdit||!partEdit.name.trim()||!partEdit.buildingId||!partEdit.shortName?.trim()||partEdit.shortName.trim().length>5)return;const saved={...partEdit,name:partEdit.name.trim(),updated:Date.now()};await db.parts.put(saved);await refreshParts();setInlineBuilding({id:'',query:''});setFocused(saved);setPartEdit(null)};const deletePart=async(p:Part)=>{if(!(await confirmDialog(`Bauteil „${p.name}“ endgültig löschen?`)))return;await db.transaction('rw',db.parts,db.partChecks,db.planAreas,async()=>{await db.parts.delete(p.id);await db.partChecks.where('partId').equals(p.id).delete();await db.planAreas.where('projectId').equals(p.projectId).filter(area=>area.entityType==='part'&&area.entityId===p.id).delete()});await refreshParts();setFocused(null);setPartEdit(null)};const savePart=async()=>{if(!partDraft)return;await db.parts.put(partDraft);setParts(await db.parts.where('projectId').equals(current!).toArray());setPartDraft(null)};const exportProject=async()=>{
 if(!current)return;
 try{
  const backup=await withLoading(()=>exportProjectBackup(current));
  downloadBlob(backup.file,projectExportName(`${backup.project.name.replace(/[^a-z0-9_-]/gi,'_')}.sbauakte.json`,backup.project.shortName));
 }catch(error){notify('Projektsicherung fehlgeschlagen: '+String(error),'error')}
};
const importProject=async(file:File)=>{
 try{
  const backup=await withLoading(()=>readProjectBackup(file));
  const exists=!!await db.projects.get(backup.project.id);
  if(exists&&!await confirmDialog('Projekt-ID existiert bereits. Daten überschreiben?'))return;
  await withLoading(()=>restoreProjectBackup(backup,exists));
  await refresh();
  notify('Projekt importiert.','success');
 }catch(error){notify('Import fehlgeschlagen: '+String(error),'error')}
};
const buildingById=new Map(buildings.map(building=>[building.id,building]));
const buildingName=(part:Part)=>buildingById.get(part.buildingId||'')?.name||part.building?.trim()||'';
const markersFor=(part:Part)=>projectMarkers.filter(marker=>marker.entityType==='part'&&marker.entityId===part.id&&marker.points.length);
const partPlanIds=(part:Part)=>[...new Set([part.planId,...markersFor(part).map(marker=>marker.planId)])].filter(id=>plans.some(plan=>plan.id===id));
const planTarget=(part:Part,targetId:string)=>{
 if(!targetId)return null;
 if(part.planId===targetId&&part.x>=0&&part.y>=0)return part;
 const markers=markersFor(part).filter(marker=>marker.planId===targetId);
 const marker=markers.find(item=>item.markerType==='pin')||markers[0];
 if(!marker)return null;
 const sum=marker.points.reduce((result,point)=>({x:result.x+point.x,y:result.y+point.y}),{x:0,y:0});
 return {...part,planId:targetId,page:marker.page,x:sum.x/marker.points.length,y:sum.y/marker.points.length};
};
const subjectEntity=planSubject?.type==='building'?buildingById.get(planSubject.id):parts.find(part=>part.id===planSubject?.id);
const openRelatedPlan=(id:string)=>{
 if(!plans.some(item=>item.id===id))return;
 if(area==='Übersichtspläne'){
  if(id!==planId&&planId)setPlanTrail(trail=>[...trail,{id:planId,viewport:planViewports.current.get(planId),subject:planSubject}]);
 }else{setPlanTrail([]);setMax(false)}
 setPlanSubject(null);setPlanFocus(null);setMenu('');setPlanId(id);setArea('Übersichtspläne');
};
const previousPlan=[...planTrail].reverse().find(entry=>plans.some(item=>item.id===entry.id));
const returnToPlan=()=>{
 if(!previousPlan)return;
 if(previousPlan.viewport)planViewports.current.set(previousPlan.id,previousPlan.viewport);
 setPlanTrail(planTrail.slice(0,planTrail.lastIndexOf(previousPlan)));
 setPlanFocus(null);setPlanSubject(previousPlan.subject);setMenu('');setPlanId(previousPlan.id);
};
const openSubjectDetails=(subject:PlanSubject)=>{
 setMax(false);setMenu('');
 if(subject.type==='building'){
  setBuildingSelection(selection=>selection.id===subject.id?selection:{id:subject.id,query:''});setArea('Bauwerke');
 }else{
  const part=parts.find(item=>item.id===subject.id);
  if(part){setFocused(part);setArea('Bauteile')}
 }
};
useEffect(()=>{
 if(area!=='Übersichtspläne'||!planSubject)return;
 const close=(event:KeyboardEvent)=>{if(event.key==='Escape'&&!event.defaultPrevented&&!document.querySelector('[role=alertdialog]')){event.preventDefault();setPlanSubject(null)}};
 window.addEventListener('keydown',close);
 return()=>window.removeEventListener('keydown',close);
},[area,planSubject]);
const partQuery=partSearch.trim().toLocaleLowerCase('de');
const planPartGroups=menu==='parts'?groupParts(parts.filter(part=>partPlanIds(part).includes(planId)&&
 [part.name,part.number,part.shortName,buildingName(part),buildingById.get(part.buildingId||'')?.shortName].join(' ').toLocaleLowerCase('de').includes(partQuery)),buildingById):[];
const partGroups=area==='Bauteile'?groupParts(parts.filter(part=>
 (!partCategory||part.categoryId===partCategory)&&[part.name,part.description,part.shortName,buildingName(part)].join(' ').toLocaleLowerCase('de').includes(partQuery)),buildingById):[];
if(area==='Bauteile'&&!partCategory){
 for(const b of buildings){
  if(!partGroups.some(g=>g.id===b.id)&&[b.name,b.shortName].join(' ').toLocaleLowerCase('de').includes(partQuery))partGroups.push({id:b.id,name:b.name,parts:[]});
 }
 partGroups.sort((a,b)=>a.name.localeCompare(b.name,'de',{numeric:true}));
}
const visibleParts=partGroups.flatMap(group=>group.parts);
const focusedIndex=visibleParts.findIndex(p=>p.id===focused?.id);const selectedPart=parts.find(p=>p.id===focused?.id);return <><header className={current?"app-header has-project":"app-header home-header"}><div className="brand" onClick={()=>{setCurrent(null);setMenu('');setTourActive(false)}}>{current&&<img className="brand-logo" src={import.meta.env.BASE_URL+'sbau-logo.svg'} alt="Sächsische Bau GmbH"/>}<strong>sbau.akte</strong><small>{APP_VERSION}</small></div>{current?<><button className="compact" onClick={()=>{if(area==='Übersichtspläne'&&previousPlan){returnToPlan();return}const previous=backStack.current.pop();if(previous){lastArea.current=previous;setArea(previous)}else setCurrent(null);setMenu('')}}><ArrowLeft size={17}/><span className="desktop">Zurück</span></button><span className="project-title">{project?.name}</span><div className="menus"><ProjectSyncControls shortName={project?.shortName} key={current} projectId={current!} panel={syncPanel} onSynced={onProjectSynced}/><button type="button" aria-haspopup="true" aria-expanded={menu==='projects'} onClick={()=>setMenu(menu==='projects'?'':'projects')}>Projekte <ChevronDown size={14}/></button><button type="button" className="menu-areas" aria-haspopup="true" aria-expanded={menu==='areas'} aria-label={'Bereiche, aktuell: '+areaLabel(area)} onClick={()=>setMenu(menu==='areas'?'':'areas')}><span className="menu-current">{areaLabel(area)}</span> <ChevronDown size={14}/></button></div>{(menu==='projects'||menu==='areas')&&
 <div className={`dropdown project-navigation ${menu==='areas'?'area-dropdown':'project-dropdown'}`} role="group" aria-label={menu==='projects'?'Projekt':'Bereiche'}>
  {menu==='projects'?<>
   <div role="group" aria-labelledby="project-group">
    <div className="dropdown-group" id="project-group">Projekt</div>
    <button type="button" onClick={()=>{setEdit(empty());setMenu('')}}><Plus size={16}/> Neues Projekt</button>
    <button type="button" onClick={()=>{setEdit({...project!});setMenu('')}}><Pencil size={16}/> Projekt bearbeiten</button>
    <button type="button" onClick={()=>{setCurrent(null);setMenu('');setTourActive(false)}}><FolderOpen size={16}/> Projekt wechseln</button>
    {current===DEMO_ID&&<button type="button" onClick={()=>{setTourActive(true);setMenu('')}}><BookOpen size={16}/> Tour öffnen</button>}
   </div>
   <div role="group" aria-labelledby="project-management-group">
    <div className="dropdown-group" id="project-management-group">Verwaltung</div>
    <button type="button" onClick={()=>{exportProject();setMenu('')}}><Download size={16}/> Projekt exportieren</button>
    <button type="button" className="danger" onClick={()=>{remove();setMenu('')}}><Trash2 size={16}/> Projekt löschen</button>
   </div>
  </>:areaGroups.map((g,index)=>
   <div key={g.title} role="group" aria-labelledby={'area-group-'+index}>
    <div className="dropdown-group" id={'area-group-'+index}>{g.title}</div>
    {g.items.map(it=>
     <button key={it.id} type="button" className={area===it.id?'active':''} aria-current={area===it.id?'page':undefined} onClick={()=>{setArea(it.id);setMenu('')}}><AreaIcon area={it.id}/> {it.label}</button>
    )}
   </div>
  )}
 </div>
}</>:<span className="topright"><button type="button" aria-label="Darstellung" aria-expanded={menu==='settings'} onClick={()=>setMenu(menu==='settings'?'':'settings')}><Settings size={18}/></button>{menu==='settings'&&<div className="dropdown right"><label className="field-label">Darstellung<select value={theme} onChange={e=>setTheme(e.target.value)}><option value="auto">Automatisch</option><option value="light">Hell</option><option value="dark">Dunkel</option></select></label></div>}</span>}</header>{!current?<main className="home"><div className="home-hero"><img src={import.meta.env.BASE_URL+'sbau-logo.svg'} alt="Sächsische Bau GmbH"/><div className="home-app-title">sbau<span>.akte</span></div><p>DIGITALE BAUAKTE · PLANUNG · DOKUMENTATION</p></div><section className={'demo-entry'+(projects.some(p=>p.id!==DEMO_ID&&!p.deleted)&&!demoOpen?' is-compact':'')} aria-label="Einführungstour"><div className="demo-entry-title"><BookOpen size={28}/><div><h2>sbau.akte kennenlernen</h2><p>Interaktive Übungen mit dem fiktiven Ingenieurbauprojekt „EÜ Lindenstraße – Neustadt“.</p></div>{projects.some(p=>p.id!==DEMO_ID&&!p.deleted)&&<button type="button" className="demo-toggle" aria-expanded={demoOpen} onClick={()=>setDemoOpen(o=>!o)}>{demoOpen?'Einklappen':'Musterprojekt & Tour'}</button>}</div><div className="demo-entry-actions"><button className="primary" disabled={demoBusy} onClick={()=>void startTour()}><Plus size={17}/> {demoBusy?'Musterprojekt wird erstellt …':'Tour starten oder fortsetzen'}</button><button disabled={demoBusy} onClick={()=>void openDemo()}><FolderOpen size={17}/> Musterprojekt frei erkunden</button><button disabled={demoBusy} title="Setzt alle Änderungen am Musterprojekt zurück" onClick={async()=>{if(await confirmDialog('Alle Änderungen am fiktiven Musterprojekt zurücksetzen?',{confirmLabel:'Zurücksetzen',danger:true}))void startTour(true)}}><RotateCcw size={17}/> Demo zurücksetzen</button></div><p className="demo-notice">DEMO – alle Pläne, Bilder, Qualitätsnachweise und Abrechnungswerte sind synthetisch und nicht für reale Bauvorhaben geeignet.</p></section><div className="home-heading"><div><div className="eyebrow">PROJEKTVERWALTUNG</div><h1>Meine Bauvorhaben</h1><p>Alle Bauvorhaben und Dokumentationen an einem Ort.</p></div><div className="home-project-actions"><button className="primary" onClick={()=>setEdit(empty())}><Plus size={18}/> Neues Bauvorhaben</button><button type="button" onClick={()=>{setTrashOpen(true);void refresh().catch(error=>showError(String(error)))}}><Trash2 size={17}/> Papierkorb{trashedProjects.length>0&&' ('+trashedProjects.length+')'}</button><ProjectSyncControls shortName={project?.shortName} onSynced={onProjectSynced} onImportBackup={file=>void importProject(file)}/></div></div><div className="search"><Search size={18}/><input placeholder="Bauvorhaben oder Kostenstelle suchen" value={query} onChange={e=>setQuery(e.target.value)}/></div><div className="project-grid">{projects.filter(p=>(p.name+p.costCenter).toLowerCase().includes(query.toLowerCase())).map(p=><button className="project-card" key={p.id} disabled={p.id===DEMO_ID&&demoBusy} onClick={()=>{
 if(p.id===DEMO_ID){void openDemo();return}
 setCurrent(p.id);setArea('Dashboard')
}}><div className="project-icon"><HardHat size={24}/></div><strong>{p.name}</strong><ProjectSyncBadge projectId={p.id}/>{p.id===DEMO_ID&&<small className="demo-chip">DEMO · FIKTIVE DATEN</small>}<span>{p.client||'Kein Bauherr hinterlegt'}</span><div className="meta"><span>Kostenstelle: {p.costCenter||'–'}</span><span>{new Date(p.updated).toLocaleDateString('de-DE')}</span></div></button>)}{!projects.length&&<div className="empty"><FolderOpen size={36}/><h2>Noch keine Bauvorhaben</h2><p>Erstelle dein erstes Bauvorhaben oder importiere eine Sicherung.</p></div>}</div><ProgramInfo/>{trashOpen&&<ProjectTrash projects={trashedProjects} onChange={refresh} onClose={()=>setTrashOpen(false)}/>}</main>:<div className="workspace">{area==='Dashboard'?(project?<Dashboard project={project} parts={parts} buildings={buildings} plans={plans} photos={photos} documents={documents} onOpenRecent={(kind,id)=>{setRecentTarget({kind,id});setFocused(null);setMenu('');setArea(kind==='photo'?'Fotodokumentation':'Qualitätsnachweise')}} onNavigate={a=>{setArea(a);setMenu('')}} onEdit={()=>setEdit(project)}/>:null):area==='Bauwerke'?<StructureWorkspace projectId={current!} plans={plans} parts={parts} categories={categories} tab="buildings" onReload={reloadStructure} onOpenPlan={openRelatedPlan}
 buildingNavigation={{selection:buildingSelection,setSelection:setBuildingSelection,markers:projectMarkers,onOpenPart:part=>{setFocused(part);setArea('Bauteile')}}}/>:area==='Planverwaltung'?<StructureWorkspace projectId={current!} plans={plans} parts={parts} categories={categories} tab="plans" onAsBuilt={id=>{setPlanId(id);setArea('Bestandsplanung')}} onReload={reloadStructure} onOpenPlan={openRelatedPlan}/>:area==='Gesamtdokumentation'?<DocumentationExport project={project!} buildings={buildings} parts={parts}/>:area==='Übersichtspläne'?<><div className="planbar"><div className="left-tools"><AreaHeading area="Übersichtspläne">Planviewer</AreaHeading><select aria-label="Plan auswählen" value={planId} onChange={event=>{setPlanTrail([]);setPlanSubject(null);setPlanFocus(null);setPlanId(event.target.value)}}>
 <option value="">Plan auswählen</option>{planLevels.map(([level,title])=><optgroup key={level} label={title}>
 {plans.filter(item=>(item.level||'overview')===level).sort(planNameOrder).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
 </optgroup>)}</select><button type="button" aria-label="Plan hinzufügen" title="Plan hinzufügen" onClick={()=>setArea('Planverwaltung')}><Plus size={17}/> <span className="desktop">Plan hinzufügen</span></button></div><div className="plan-primary-tools" ref={setToolbarHost}/><div className="right-tools"><button aria-label="Bauteile" title="Bauteile" onClick={()=>{setPlanSubject(null);setMenu(menu==='parts'?'':'parts')}}><Layers size={17}/> <span className="desktop">Bauteile</span></button></div></div>{menu==='parts'&&<aside className="parts-panel"><div className="panel-title"><strong>Bauteile</strong><button onClick={()=>setMenu('')}><X size={18}/></button></div><input className="panel-search" aria-label="Bauteile im Plan suchen" placeholder="Bauteil suchen …" value={partSearch} onChange={e=>setPartSearch(e.target.value)}/>{planPartGroups.map(group=><section className="plan-part-group" key={group.id}>
 <h3>{group.name||'Ohne Bauwerk'}</h3>
 {group.parts.map(p=><button type="button" key={p.id} onClick={()=>{setMenu('');setFocused(p);setPlanFocus(planTarget(p,planId));setPlanSubject({type:'part',id:p.id})}}>{p.name}</button>)}
 </section>)}{!planPartGroups.length&&<p>Keine passenden Bauteile auf diesem Plan.</p>}</aside>}<div className={'planstage '+(max?'max':'')}>{plan?<PlanViewer toolbarHost={toolbarHost} key={plan.id+':'+plan.revision} plan={plan} initialViewport={planViewports.current.get(plan.id)} rememberViewport={rememberPlanViewport} onPartFocused={clearPlanFocus} parts={parts} categories={categories} buildings={buildings} onReload={reloadStructure} max={max} onToggleMax={()=>setMax(m=>!m)} focusPart={planFocus} onCreate={(x,y,page)=>{if(!buildings.length){notify('Bitte zuerst unter Bauwerke ein Bauwerk anlegen.','info');setArea('Bauwerke');return}setPartDraft({id:uid(),projectId:current!,planId:plan.id,name:'',shortName:'',buildingId:buildings[0].id,categoryId:categories[0]?.id||'',description:'',x,y,page,pinShape:'Kreis',pinOpacity:100})}} onBackToPlan={previousPlan?returnToPlan:undefined} onSelect={subject=>{setMenu('');setPlanSubject(subject)}}/>:<div className="plan-empty"><MapIcon size={48}/><h2>Dein Plan. Deine Bauakte.</h2><p>Füge einen Übersichtsplan hinzu, um mit der Dokumentation zu beginnen.</p><button className="primary" onClick={()=>setArea('Planverwaltung')}><Plus size={16}/> Plan hinzufügen</button></div>}{plan&&planSubject&&subjectEntity&&<aside className="viewer-related-panel" aria-label="Zugehörige Pläne">
 <div className="panel-title"><div><small>{planSubject.type==='building'?'Bauwerk':'Bauteil'}</small><h3>{subjectEntity.name}</h3></div>
  <button type="button" aria-label="Zugehörige Pläne schließen" onClick={()=>setPlanSubject(null)}><X size={18}/></button>
 </div>
 <button type="button" onClick={()=>openSubjectDetails(planSubject)}>{planSubject.type==='building'?'Bauwerksdetails öffnen':'Bauteilakte öffnen'}</button>
 <RelatedPlanList entries={relatedPlans(planSubject,plans,parts,projectMarkers)} currentPlanId={plan.id} onOpen={openRelatedPlan}/>
 </aside>}</div><div className="hint">{plan?'Markierungsmodus aktivieren, um Bauteile zu setzen · Pinch-Zoom und Verschieben im Plan':'PDF, JPG oder PNG hochladen'}</div></>:area==='Bestandsplanung'?<AsBuiltWorkspace shortName={project?.shortName} initialPlanId={planId} projectId={current!} plans={plans} parts={parts} buildings={buildings} categories={categories}/>:area==='Fotodokumentation'?<PhotoWorkspace onStructureChanged={reloadStructure} shortName={project?.shortName} initialPhoto={recentTarget?.kind==='photo'?photos.find(item=>item.id===recentTarget.id):undefined} projectId={current!} projectName={project?.name} parts={parts} categories={categories} photos={photos} buildings={buildings} onRefresh={async()=>setPhotos(await db.photos.where('projectId').equals(current!).toArray())} initialPartId={focused?.id||''}/>:area==='Qualitätsnachweise'?<DocumentWorkspace shortName={project?.shortName} initialDocument={recentTarget?.kind==='doc'?documents.find(item=>item.id===recentTarget.id):undefined} key={current} projectId={current!} parts={parts} buildings={buildings} initialPartId={focused?.id||''} onCountChange={async()=>setDocuments(await db.documents.where('projectId').equals(current!).toArray())}/>:area==='Leistungsverzeichnis'?<AccountingWorkspace shortName={project?.shortName} key={current!+':lv'} projectId={current!} mode="lv" plans={plans} parts={parts} onRecordPosition={positionId=>{setAccountingStart({projectId:current!,positionId});setArea('Abrechnung')}}/>:area==='Abrechnung'?<AccountingWorkspace shortName={project?.shortName} key={current!+':accounting'} projectId={current!} start={accountingStart?.projectId===current?accountingStart:null} onStartConsumed={()=>setAccountingStart(null)} mode="accounting" plans={plans} parts={parts}/>:area==='Einstellungen'?<section className="section project-settings">
 <div className="workspace-heading"><AreaHeading area="Einstellungen">Projekteinstellungen</AreaHeading></div>
 <div className="settings-panels">
  <section className="settings-panel">
   <h3>Projekt</h3>
   <div className="settings-list">
    <button onClick={()=>setEdit({...project!})}><Pencil size={16}/> Projektinformationen bearbeiten</button>
    <button onClick={exportProject}><Download size={16}/> Projekt sichern / exportieren (JSON)</button>
    <button onClick={remove} className="danger"><Trash2 size={16}/> Projekt in Papierkorb verschieben</button>
   </div>
  </section>
  <section className="settings-panel">
   <h3>Darstellung</h3>
   <label className="field-label">Farbschema<select value={theme} onChange={e=>setTheme(e.target.value)}>
    <option value="auto">Automatisch</option><option value="light">Hell</option><option value="dark">Dunkel</option>
   </select></label>
  </section>
 </div>
 <div ref={setSyncPanel}/>
 <CategorySettings projectId={current!} onChanged={async()=>{const c=await effectiveCategories('component',current!);setCategories(c.map(x=>({id:x.id,projectId:current!,name:x.name,color:x.color||'#89939e',order:x.sortOrder})))}}/>
 <DocumentKindSettings projectId={current!}/>
</section>:area==='Nachweisübersicht'?<DocumentationOverview shortName={project?.shortName} projectId={current!} parts={parts} categories={categories} onOpenPart={p=>{setFocused(p);setArea('Bauteile')}}/>:area==='Bauteile'?<section className="section"><div className="parts-heading"><div><AreaHeading area="Bauteile">Bauwerke &amp; Bauteile</AreaHeading></div>
<div className="ar-controls"><button onClick={()=>setNewBuilding({id:uid(),projectId:current!,name:'',shortName:'',description:'',created:Date.now(),color:DEFAULT_BUILDING_COLOR})}><Plus size={16}/> Bauwerk hinzufügen</button><button className="primary" onClick={()=>setPartEdit({id:uid(),projectId:current!,planId:'',name:'',shortName:'',buildingId:inlineBuilding.id||selectedPart?.buildingId||buildings[0]?.id||'',categoryId:categories[0]?.id||'',description:'',x:-1,y:-1,updated:Date.now()})}><Plus size={16}/> Bauteil hinzufügen</button></div></div>
{newBuilding&&<BuildingEditor building={newBuilding} creating onClose={()=>setNewBuilding(null)} onSaved={async b=>{await reloadStructure();setInlineBuilding({id:b.id,query:''});setPartSearch('');setPartCategory('')}}/>}
<div className="parts-filters"><input aria-label="Bauteil suchen" placeholder="Bauteil suchen …" value={partSearch} onChange={e=>setPartSearch(e.target.value)}/><select aria-label="Bauteilkategorie" value={partCategory} onChange={e=>setPartCategory(e.target.value)}><option value="">Alle Kategorien</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div><div className="parts-layout"><div className="parts-list" aria-label="Bauteilliste">{partGroups.map(group=><section className="parts-list-group" key={group.id}>
 <div className="building-branch">
  <button type="button" aria-expanded={!collapsed.includes(group.id)} aria-label={'Bauteile von '+group.name} onClick={()=>setCollapsed(collapsed.includes(group.id)?collapsed.filter(id=>id!==group.id):[...collapsed,group.id])}><ChevronDown size={16}/></button>
  <button type="button" aria-pressed={inlineBuilding.id===group.id} disabled={!buildingById.has(group.id)} onClick={()=>setInlineBuilding({id:group.id,query:''})}>{group.name||'Ohne Bauwerk'} ({group.parts.length})</button>
 </div>
 {!collapsed.includes(group.id)&&group.parts.map(p=><button type="button" className={'part-list-item '+(!inlineBuilding.id&&focused?.id===p.id?'active':'')} aria-pressed={!inlineBuilding.id&&focused?.id===p.id} key={p.id} onClick={()=>{setInlineBuilding({id:'',query:''});setFocused(p)}}>
  <span className="part-dot" style={{background:categories.find(c=>c.id===p.categoryId)?.color||'#2674c7'}}/>
  <span><strong>{p.name}</strong><small>{categories.find(c=>c.id===p.categoryId)?.name||'Ohne Kategorie'} · {partPlanIds(p).map(id=>plans.find(pl=>pl.id===id)?.name).join(', ')||'Plan fehlt'}</small></span>
 </button>)}
 </section>)}<div className="parts-list-count">{visibleParts.length} von {parts.length} Bauteilen</div>{!parts.length&&<p>Über „Bauteil hinzufügen“ legst du das erste Bauteil an.</p>}{parts.length>0&&!visibleParts.length&&<p className="filter-empty">Keine Bauteile für diese Filter gefunden.</p>}</div><div className="part-detail">{inlineBuilding.id?<StructureWorkspace embedded projectId={current!} plans={plans} parts={parts} categories={categories} tab="buildings" onReload={reloadStructure} onOpenPlan={openRelatedPlan}
 buildingNavigation={{selection:inlineBuilding,setSelection:setInlineBuilding,markers:projectMarkers,onOpenPart:p=>{setInlineBuilding({id:'',query:''});setFocused(p)}}}/>:selectedPart?<><div className="part-navigation"><span>{focusedIndex>=0?`${focusedIndex+1} von ${visibleParts.length}`:'Bauteil außerhalb des Filters'}</span><div><button type="button" disabled={focusedIndex<=0} onClick={()=>setFocused(visibleParts[focusedIndex-1])} aria-label="Vorheriges Bauteil">← Zurück</button><button type="button" disabled={focusedIndex<0||focusedIndex>=visibleParts.length-1} onClick={()=>setFocused(visibleParts[focusedIndex+1])} aria-label="Nächstes Bauteil">Weiter →</button></div></div><div className="detail-heading"><div><small>BAUTEILDETAILS</small><h2>{selectedPart.name}</h2><div className="detail-actions"><button className="primary" onClick={()=>setPartEdit({...selectedPart})}><Pencil size={16}/> Bearbeiten</button></div></div><span className="detail-category" style={{borderColor:categories.find(c=>c.id===selectedPart.categoryId)?.color||'#2674c7'}}>{categories.find(c=>c.id===selectedPart.categoryId)?.name||'Ohne Kategorie'}</span></div><dl><dt>Kurzbezeichnung</dt><dd>{selectedPart.shortName||'–'}</dd><dt>Bauwerk</dt><dd>{selectedPart.buildingId&&buildingById.has(selectedPart.buildingId)?<button className="ar-link" onClick={()=>setInlineBuilding({id:selectedPart.buildingId!,query:''})}>{buildingName(selectedPart)}</button>:buildingName(selectedPart)||'–'}</dd><dt>Pläne mit Markierung</dt><dd>{partPlanIds(selectedPart).map(id=>plans.find(plan=>plan.id===id)?.name).join(', ')||'Nicht verfügbar'}</dd><dt>Beschreibung</dt><dd>{selectedPart.description||'Keine Beschreibung'}</dd></dl><PartDossier onChanged={reloadStructure} shortName={project?.shortName} part={selectedPart} photos={photos} documents={documents} plans={plans} related={relatedPlans({type:'part',id:selectedPart.id},plans,parts,projectMarkers)} onOpenRelated={openRelatedPlan} onOpenPhotos={()=>setArea('Fotodokumentation')} onOpenDocuments={()=>setArea('Qualitätsnachweise')} onOpenPlan={()=>{const ids=partPlanIds(selectedPart);const id=ids.includes(planId)?planId:ids[0];if(id){openRelatedPlan(id);setPlanFocus(planTarget(selectedPart,id))}else setArea('Übersichtspläne')}} onRecordWork={()=>{
 setAccountingStart({projectId:current!,partId:selectedPart.id,planId:recentPlan.current.get(current!)||partPlanIds(selectedPart)[0]||''});
 setArea('Abrechnung');
 }}/><div className="detail-danger"><button className="danger" onClick={()=>deletePart(selectedPart)}><Trash2 size={16}/> Bauteil löschen</button></div></>:<div className="detail-placeholder">Wähle links ein Bauteil aus, um die Details zu öffnen.</div>}</div></div></section>:null}</div>}{tourActive&&current===DEMO_ID&&<GuidedTour area={area} onArea={setArea} onExit={()=>setTourActive(false)}/>} {edit&&<GuardedDialog value={edit} onDiscard={()=>setEdit(null)} disabled={coverBusy}>{requestClose=><form className="modal" onClick={e=>e.stopPropagation()} onSubmit={e=>{e.preventDefault();if(!coverBusy)void update(edit).catch(error=>showError(String(error)))}}><div className="modal-head"><h2>{projects.some(p=>p.id===edit.id)?'Bauvorhaben bearbeiten':'Neues Bauvorhaben'}</h2><button type="button" aria-label="Schließen" onClick={requestClose}><X size={20}/></button></div><div className="form-grid">{fields.map(([key,label])=><label key={key} className={key==='description'||key==='notes'?'wide':''}>{label}{key==='description'||key==='notes'?<textarea value={String(edit[key]||'')} onChange={e=>setEdit({...edit,[key]:e.target.value})}/>:<input required={key==='name'} type={key==='start'||key==='end'?'date':'text'} value={String(edit[key]||'')} onChange={e=>setEdit({...edit,[key]:e.target.value})}/>}</label>)}</div><ProjectCoverField key={edit.id} image={edit.coverImage} view={edit.coverView} onBusy={setCoverBusy} onChange={coverImage=>setEdit(previous=>previous?.id===edit.id?{...previous,coverImage,coverView:undefined}:previous)} onViewChange={coverView=>setEdit(previous=>previous?.id===edit.id?{...previous,coverView}:previous)}/><div className="modal-actions"><button type="button" onClick={requestClose}>Abbrechen</button><button className="primary" type="submit" disabled={coverBusy}>Speichern</button></div></form>}</GuardedDialog>}{partEdit&&<GuardedDialog value={partEdit} onDiscard={()=>setPartEdit(null)}>{requestClose=><form className="modal small" onClick={e=>e.stopPropagation()} onSubmit={e=>{e.preventDefault();savePartEdit()}}><div className="modal-head"><h2>{parts.some(p=>p.id===partEdit.id)?'Bauteil bearbeiten':'Bauteil hinzufügen'}</h2><button type="button" aria-label="Schließen" onClick={requestClose}><X size={20}/></button></div><label>Bezeichnung<input required value={partEdit.name} onChange={e=>setPartEdit({...partEdit,name:e.target.value})}/></label><label>Kurzbezeichnung (1–5 Zeichen)<input required maxLength={5} value={partEdit.shortName||''} onChange={e=>setPartEdit({...partEdit,shortName:e.target.value})}/></label><label>Bauwerk<select value={partEdit.buildingId||''} onChange={e=>setPartEdit({...partEdit,buildingId:e.target.value,building:buildings.find(b=>b.id===e.target.value)?.name||''})}><option value="">Bauwerk auswählen</option>{buildings.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label><label>Kategorie<select value={partEdit.categoryId} onChange={e=>setPartEdit({...partEdit,categoryId:e.target.value})}>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Beschreibung<textarea value={partEdit.description} onChange={e=>setPartEdit({...partEdit,description:e.target.value})}/></label><div className="modal-actions"><button type="button" onClick={requestClose}>Abbrechen</button><button className="primary" type="submit">Änderungen speichern</button></div></form>}</GuardedDialog>}{partDraft&&<GuardedDialog value={partDraft} onDiscard={()=>setPartDraft(null)}>{requestClose=><form className="modal small" onSubmit={e=>{e.preventDefault();savePart()}}><div className="modal-head"><h2>Bauteil markieren</h2><button type="button" aria-label="Schließen" onClick={requestClose}><X size={20}/></button></div><label>Bezeichnung<input required autoFocus value={partDraft.name} onChange={e=>setPartDraft({...partDraft,name:e.target.value})}/></label><label>Kurzbezeichnung (1–5 Zeichen)<input required maxLength={5} value={partDraft.shortName||''} onChange={e=>setPartDraft({...partDraft,shortName:e.target.value})}/></label><label>Bauwerk<select value={partDraft.buildingId||''} onChange={e=>setPartDraft({...partDraft,buildingId:e.target.value,building:buildings.find(b=>b.id===e.target.value)?.name||''})}>{buildings.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label><label>Kategorie<select value={partDraft.categoryId} onChange={e=>setPartDraft({...partDraft,categoryId:e.target.value})}>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Beschreibung<textarea value={partDraft.description} onChange={e=>setPartDraft({...partDraft,description:e.target.value})}/></label><div className="modal-actions"><button type="button" onClick={requestClose}>Abbrechen</button><button type="submit" className="primary">Bauteil speichern</button></div></form>}</GuardedDialog>}<LoadingIndicator/><DialogHost/></>}

window.addEventListener('error', event => {
  const root = document.getElementById('root');
  if (root && !root.querySelector('[data-sbau-error]')) {
    const panel = document.createElement('pre'); panel.dataset.sbauError = 'true';
    panel.style.cssText = 'white-space:pre-wrap;padding:24px;color:#b91c1c;background:#fff;font:14px system-ui';
    panel.textContent = 'sbau.akte konnte nicht gestartet werden: ' + (event.message || 'Unbekannter Fehler');
    root.replaceChildren(panel);
  }
});
startMicrosoftSignIn();
createRoot(document.getElementById('root')!).render(<App/>);
