import {useEffect,useState} from 'react';
import {liveQuery} from 'dexie';
import {Download,FileText} from 'lucide-react';
import AreaHeading from './AreaHeading';
import {projectCategoryCatalog} from './categoryService';
import {db,type AppCategory,type Building,type ConstructionDocument,type Part,type Photo,type Plan,type PlanArea,type Project} from './db';
import {byName,entityLabel,exportDocumentation,qualityGroups,type Covers,type Scope,type TocDetail} from './documentationPdf';
import {notify} from './dialogs';
import {useLoadingIndicator} from './LoadingIndicator';
import {photoBuildingIds,photoPartIds} from './photoLinks';
import PlanExcerpt,{excerptKey,excerptOptions,type ExcerptConfig} from './PlanExcerpt';

export default function DocumentationExport({project,buildings,parts}:{
 project:Project;buildings:Building[];parts:Part[];
}){
 const [scope,setScope]=useState<Scope>('project');
 const [target,setTarget]=useState('');
 const [detail,setDetail]=useState<TocDetail>('overview');
 const [covers,setCovers]=useState<Covers>({chapters:true,buildings:true,parts:false});
 const [configs,setConfigs]=useState<Record<string,ExcerptConfig>>({});
 const [data,setData]=useState<{photos:Photo[];documents:ConstructionDocument[];catalog:AppCategory[];plans:Plan[];markers:PlanArea[]}>();
 const [busy,setBusy]=useState(false);
 const [loadError,setLoadError]=useState(false);
 useLoadingIndicator(busy);

 useEffect(()=>{
  setData(undefined);setLoadError(false);
  const id=project.id;
  const subscription=liveQuery(async()=>{
   const [photos,documents,globalCategories,storedProject,plans,markers]=await Promise.all([
    db.photos.where('projectId').equals(id).toArray(),
    db.documents.where('projectId').equals(id).toArray(),
    db.appCategories.where('system').equals('quality').toArray(),
    db.projects.get(id),
    db.plans.where('projectId').equals(id).toArray(),
    db.planAreas.where('projectId').equals(id).toArray()
   ]);
   const catalog=new Map(globalCategories.filter(category=>category.scope==='global'||category.projectId===id).map(category=>[category.id,category]));
   for(const category of storedProject?.categoryStandards||[])if(category.system==='quality')catalog.set(category.id,category);
   return {photos,documents,catalog:[...catalog.values()],plans,markers};
  });
  let active=true;
  const onError=(error:unknown)=>{if(active){setLoadError(true);notify('Exportdaten konnten nicht geladen werden: '+String(error),'error')}};
  let stop=()=>{};
  void projectCategoryCatalog('quality',id).then(()=>{
   if(!active)return;
   const live=subscription.subscribe({next:setData,error:onError});
   stop=()=>live.unsubscribe();
  },onError);
  return()=>{active=false;stop()};
 },[project.id]);

 const selectedParts=parts.filter(part=>scope==='project'||(scope==='part'?part.id===target:part.buildingId===target));
 const partIds=new Set(selectedParts.map(part=>part.id));
 const photos=(data?.photos||[]).filter(photo=>scope==='project'||photoPartIds(photo).some(id=>partIds.has(id))||
  (scope==='building'&&photoBuildingIds(photo,parts).includes(target))).sort((a,b)=>a.captured.localeCompare(b.captured)||byName(a.name,b.name));
 const quality=qualityGroups(data?.documents||[],buildings,parts,scope,target);
 const objects=quality.buildings.flatMap(group=>[
  ...(covers.buildings&&group.entity?[{entity:group.entity,type:'building' as const}]:[]),
  ...(covers.parts?group.parts.flatMap(({entity})=>entity?[{entity,type:'part' as const}]:[]):[])
 ]);
 const objectExcerpts=objects.map(({entity,type})=>{
  const markers=(data?.markers||[]).filter(marker=>marker.entityType===type&&marker.entityId===entity.id);
  if(type==='part'&&'planId' in entity&&entity.planId&&entity.x>=0&&entity.y>=0){
   markers.push({id:entity.id,projectId:project.id,entityId:entity.id,entityType:type,planId:entity.planId,page:entity.page||1,
    markerType:'pin',points:[{x:entity.x,y:entity.y}]});
  }
  return {entity,options:excerptOptions(data?.plans||[],markers)};
 });
 const exportPdf=async()=>{
  if(!data||busy||(scope!=='project'&&!target))return;
  setBusy(true);
  try{
   const excerpts=new Map(objectExcerpts.flatMap(({entity,options})=>{
    const config=configs[entity.id];
    const option=config?options.find(option=>excerptKey(option)===config.key):options[0];
    return option?[[entity.id,{option,view:config?.view}] as const]:[];
   }));
   const total=await exportDocumentation({project,scope,target,buildings,parts,photos,quality:quality.buildings,catalog:data.catalog,covers,detail,excerpts});
   notify(`${total} Seiten exportiert.`,'success');
  }catch(error){notify('Export fehlgeschlagen: '+String(error),'error')}
  finally{setBusy(false)}
 };

 return <section className="section">
  <div className="workspace-heading"><div><AreaHeading area="Gesamtdokumentation"/>
   <p>Fotodokumentation und Qualitätsnachweise als gemeinsames PDF exportieren.</p></div></div>
  <div className="settings-panel export-panel">
   <fieldset className="export-options" disabled={busy}>
    <legend>PDF zusammenstellen</legend>
    <div className="export-fields">
     <label className="field-label">Umfang<select value={scope} onChange={event=>{setScope(event.target.value as Scope);setTarget('')}}>
      <option value="project">Gesamtes Projekt</option><option value="building">Bauwerk</option><option value="part">Bauteil</option>
     </select></label>
     {scope!=='project'&&<label className="field-label">{scope==='building'?'Bauwerk':'Bauteil'}
      <select value={target} onChange={event=>setTarget(event.target.value)}>
       <option value="">Bitte auswählen</option>
       {[...(scope==='building'?buildings:parts)].sort((a,b)=>byName(a.name,b.name)).map(entity=><option key={entity.id} value={entity.id}>{entityLabel(entity)}</option>)}
      </select>
     </label>}
     <label className="field-label">Inhaltsverzeichnis<select value={detail} onChange={event=>setDetail(event.target.value as TocDetail)}>
      <option value="compact">Kompakt · Kapitel und Bauwerke</option>
      <option value="overview">Übersichtlich · auch Bauteile und Kategorien</option>
      <option value="detailed">Detailliert · auch Dokumenttitel</option>
     </select></label>
    </div>
    <fieldset className="export-cover-options"><legend>Deckblätter</legend>
     {([['chapters','Hauptkapitel'],['buildings','Bauwerke'],['parts','Bauteile']] as const).map(([key,title])=>
      <label key={key}><input type="checkbox" checked={covers[key]} onChange={event=>setCovers({...covers,[key]:event.target.checked})}/>{title}</label>)}
    </fieldset>
    {!!objectExcerpts.length&&<div className="export-excerpts"><h3>Planausschnitte auf Deckblättern</h3>
     <p>Öffne ein Deckblatt, um den Plan zu wählen und den sichtbaren Ausschnitt anzupassen.</p>
     {objectExcerpts.map(({entity,options})=><ExcerptDetails key={entity.id} title={entityLabel(entity)} label={entity.shortName||entity.name}
      options={options} config={configs[entity.id]} onChange={config=>setConfigs(previous=>({...previous,[entity.id]:config}))}/>)}
    </div>}
   </fieldset>
   <p className="export-summary"><FileText size={16}/><span>{selectedParts.length} Bauteile · {photos.length} Fotos · {quality.selected.length} Qualitätsnachweise</span></p>
   {!data&&<p role="status">{loadError?'Exportdaten sind nicht verfügbar.':'Exportdaten werden geladen …'}</p>}
   <button className="primary" disabled={!data||busy||(scope!=='project'&&!target)} onClick={()=>void exportPdf()}>
    <Download size={17}/>{busy?'PDF wird erzeugt …':'Dokumentation als PDF exportieren'}
   </button>
  </div>
 </section>;
}

function ExcerptDetails({title,...props}:React.ComponentProps<typeof PlanExcerpt>){
 const [open,setOpen]=useState(false);
 return <details className="export-excerpt" onToggle={event=>setOpen(event.currentTarget.open)}>
  <summary>{title}</summary>{open&&<PlanExcerpt title={title} {...props}/>}
 </details>;
}
