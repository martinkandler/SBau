import type {AppCategory,Building,ConstructionDocument,Part,Photo,Project} from './db';
import {documentBuildingIds,documentPartIds} from './documentLinks';
import {photoBuildingIds,photoPartIds} from './photoLinks';
import {excerptSource,defaultExcerptView,paintExcerpt,type ExcerptOption,type ExcerptView} from './PlanExcerpt';
import {photoReportPages,wrapLines} from './photoPdf';
import {drawContained,exportA4Canvases,newA4Page,originalPdfPages,PAGE_WIDTH,type PageHeader} from './printLayout';
import {imageFromBlob,projectExportName} from './pdfExport';

export type Scope='project'|'building'|'part';
export type TocDetail='compact'|'overview'|'detailed';
export type Covers={chapters:boolean;buildings:boolean;parts:boolean};
export const byName=(a:string,b:string)=>a.localeCompare(b,'de',{numeric:true,sensitivity:'base'});
export const entityLabel=(entity:Building|Part)=>[entity.shortName||('number' in entity?entity.number:undefined),entity.name].filter(Boolean).join(' - ');
type Group<T>={entity?:T;documents:ConstructionDocument[]};
type QualityBuilding=Group<Building>&{parts:Group<Part>[]};
const byEntity=<T extends {name:string}>(a:Group<T>,b:Group<T>)=>
 a.entity&&b.entity?byName(a.entity.name,b.entity.name):Number(!a.entity)-Number(!b.entity);

export function qualityGroups(documents:ConstructionDocument[],buildings:Building[],parts:Part[],scope:Scope,target:string){
 const groups=new Map<string,QualityBuilding>();
 const allBuildings=new Map(buildings.map(building=>[building.id,building]));
 const allParts=new Map(parts.map(part=>[part.id,part]));
 const group=(id?:string)=>{
  const entity=id?allBuildings.get(id):undefined,key=entity?.id||'';
  if(!groups.has(key))groups.set(key,{entity,documents:[],parts:[]});
  return groups.get(key)!;
 };
 const addPart=(part:Part,doc:ConstructionDocument)=>{
  const building=group(part.buildingId);
  let entry=building.parts.find(entry=>entry.entity?.id===part.id);
  if(!entry){entry={entity:part,documents:[]};building.parts.push(entry)}
  entry.documents.push(doc);
 };
 const selected:ConstructionDocument[]=[];
 for(const doc of documents){
  const linkedParts=documentPartIds(doc).map(id=>allParts.get(id)).filter((part):part is Part=>!!part);
  const includedParts=linkedParts.filter(part=>scope==='project'||(scope==='part'?part.id===target:part.buildingId===target));
  includedParts.forEach(part=>addPart(part,doc));
  const linkedBuildings=documentBuildingIds(doc).filter(id=>allBuildings.has(id)&&!linkedParts.some(part=>part.buildingId===id));
  const includedBuildings=scope==='part'?[]:linkedBuildings.filter(id=>scope==='project'||id===target);
  includedBuildings.forEach(id=>group(id).documents.push(doc));
  const unassigned=scope==='project'&&!linkedParts.length&&!linkedBuildings.length;
  if(unassigned)group().documents.push(doc);
  if(unassigned||includedParts.length||includedBuildings.length)selected.push(doc);
 }
 return {selected,buildings:[...groups.values()].sort(byEntity).map(building=>({...building,parts:building.parts.sort(byEntity)}))};
}

function archiveLabel(doc:ConstructionDocument,catalog:Map<string,AppCategory>){
 const category=doc.archiveCategoryId?catalog.get(doc.archiveCategoryId):undefined;
 if(!category)return doc.archiveCategoryId?'Ohne QS-Ablagekategorie':doc.kind||'Ohne QS-Ablagekategorie';
 const names=[category.name];
 const seen=new Set([category.id]);
 let parent=category.parentId?catalog.get(category.parentId):undefined;
 while(parent&&!seen.has(parent.id)){
  names.unshift(parent.name);seen.add(parent.id);parent=parent.parentId?catalog.get(parent.parentId):undefined;
 }
 return names.join(' / ');
}
function categoryGroups(documents:ConstructionDocument[],catalog:Map<string,AppCategory>){
 const categories=new Map<string,ConstructionDocument[]>();
 for(const doc of documents){
  const label=archiveLabel(doc,catalog);
  const list=categories.get(label)||[];list.push(doc);categories.set(label,list);
 }
 return [...categories].sort(([a],[b])=>byName(a,b)).map(([label,docs])=>[label,docs.sort((a,b)=>byName(a.name,b.name))] as const);
}

function coverPage(title:string,details:string[]){
 const {canvas,ctx}=newA4Page();
 ctx.fillStyle='#172c40';ctx.font='bold 46px Arial';
 let y=350;
 for(const line of wrapLines(ctx,title,1070)){ctx.fillText(line,85,y,1070);y+=56}
 ctx.fillStyle='#53677c';ctx.font='25px Arial';y+=12;
 for(const detail of details.filter(Boolean)){
  for(const line of wrapLines(ctx,detail,1070)){ctx.fillText(line,85,y,1070);y+=36}
 }
 return {canvas,ctx,end:y};
}

async function documentPages(doc:ConstructionDocument){
 if(doc.mime==='application/pdf'||/\.pdf$/i.test(doc.name))return originalPdfPages(doc.original);
 if(doc.mime.startsWith('image/')){
  const {canvas,ctx}=newA4Page();
  const img=await imageFromBlob(doc.original);
  drawContained(ctx,img,img.naturalWidth,img.naturalHeight,222,1510);
  return [canvas];
 }
 return [coverPage('Anlage: '+doc.name,['Originalformat: '+doc.mime,'Die Originaldatei ist separat verfügbar.']).canvas];
}

type TocRow={text:string;depth:number;index:number;numbered:boolean};
function contents(rows:TocRow[]){
 const pages:HTMLCanvasElement[]=[];
 const page=()=>{const {canvas,ctx}=coverPage(pages.length?'Inhaltsverzeichnis (Fortsetzung)':'Inhaltsverzeichnis',[]);pages.push(canvas);return ctx};
 let ctx=page(),y=423;
 const draw:(()=>void)[]=[];
 const levels:number[]=[];
 const right=PAGE_WIDTH-64;
 for(const row of rows){
  const left=64+row.depth*33;
  if(row.numbered){
   levels.length=row.depth+1;
   levels[row.depth]=(levels[row.depth]||0)+1;
  }
  const chapter=row.numbered?levels.join('.')+'  ':'';
  const textWidth=right-left-95;
  const font=row.depth<2?'bold 24px Arial':'21px Arial';
  ctx.font=font;
  const lines=wrapLines(ctx,chapter+row.text,textWidth);
  for(const [index,line] of lines.entries()){
   if(y>1610){ctx=page();y=423}
   const surface=ctx,baseline=y,lastLine=index===lines.length-1;
   draw.push(()=>{
    surface.fillStyle='#172c40';surface.font=font;surface.textAlign='left';
    surface.fillText(line,left,baseline,textWidth);
    if(lastLine){
     const xStart=Math.min(left+textWidth,left+surface.measureText(line).width)+10;
     surface.font='20px Arial';surface.textAlign='right';
     surface.fillText(String(row.index+pages.length+2),right,baseline,70);
     surface.fillStyle='#8296a8';
     for(let x=xStart;x<right-76;x+=7)surface.fillRect(x,baseline-4,2,2);
    }
   });
   y+=29;
  }
  y+=row.depth===0?16:6;
 }
 draw.forEach(write=>write());
 return pages;
}

type Excerpt={option:ExcerptOption;view?:ExcerptView};
type ExportOptions={
 project:Project;scope:Scope;target:string;buildings:Building[];parts:Part[];photos:Photo[];
 quality:QualityBuilding[];catalog:AppCategory[];covers:Covers;detail:TocDetail;
 excerpts:Map<string,Excerpt>;
};

export async function exportDocumentation({project,scope,target,buildings,parts,photos,quality,catalog,covers,detail,excerpts}:ExportOptions){
 const contextPart=scope==='part'?parts.find(part=>part.id===target):undefined;
 const contextBuilding=buildings.find(building=>building.id===(scope==='building'?target:contextPart?.buildingId));
 const name=contextPart?.name||contextBuilding?.name||project.name;
 const subtitle='Bauvorhaben: '+(project.shortName?.trim()||project.name);
 const heading=(building?:Building,part?:Part,title?:string):PageHeader=>({
  title,subtitle,lines:[building&&'Bauwerk: '+entityLabel(building),part&&'Bauteil: '+entityLabel(part)].filter((line):line is string=>!!line)
 });
 const base=heading(contextBuilding,contextPart);
 const pages:HTMLCanvasElement[]=[];
 const headers=new Map<HTMLCanvasElement,PageHeader>();
 const rows:TocRow[]=[];
 const categories=new Map(catalog.map(category=>[category.id,category]));
 const push=(items:HTMLCanvasElement[],header:PageHeader)=>{for(const item of items){pages.push(item);headers.set(item,header)}};
 const toc=(text:string,depth:number,index=pages.length,numbered=true)=>rows.push({text,depth,index,numbered});
 const putCover=async(entity:Building|Part,header:PageHeader,type:string)=>{
  const {canvas,ctx,end}=coverPage(entityLabel(entity),[type,project.name]);
  const excerpt=excerpts.get(entity.id);
  if(excerpt){
   try{
    const source=await excerptSource(excerpt.option);
    const crop=document.createElement('canvas');
    const view=excerpt.view||defaultExcerptView(source,excerpt.option);
    paintExcerpt(crop,source,excerpt.option,view,entity.shortName||entity.name);
    const y=Math.min(1090,Math.max(745,end+50));
    ctx.drawImage(crop,120,y,1000,500);
    ctx.font='19px Arial';ctx.fillStyle='#53677c';
    ctx.fillText(excerpt.option.plan.name+' · Seite '+excerpt.option.page,120,y+532,1000);
   }catch(error){throw Error(`Planausschnitt für „${entity.name}“ konnte nicht erstellt werden. ${String(error)}`)}
  }
  push([canvas],header);
 };
 if(photos.length){
  toc('Fotodokumentation',0);
  const scopeLines=[contextBuilding&&'Bauwerk: '+entityLabel(contextBuilding),contextPart&&'Bauteil: '+entityLabel(contextPart)].filter((line):line is string=>!!line);
  const start=pages.length+Number(covers.chapters);
  const related=photos.map(photo=>({photo,partIds:photoPartIds(photo),buildingIds:photoBuildingIds(photo,parts)}));
  for(const building of [...buildings].sort((a,b)=>byName(a.name,b.name))){
   if(contextBuilding&&building.id!==contextBuilding.id)continue;
   const first=related.findIndex(item=>item.buildingIds.includes(building.id));
   if(first<0)continue;
   toc(entityLabel(building),1,start+Math.floor(first/2));
   if(detail==='compact'&&scope!=='part')continue;
   for(const part of parts.filter(part=>part.buildingId===building.id&&(!contextPart||part.id===contextPart.id)).sort((a,b)=>byName(a.name,b.name))){
    const index=related.findIndex(item=>item.partIds.includes(part.id));
    if(index>=0)toc(entityLabel(part),2,start+Math.floor(index/2));
   }
  }
  push(await photoReportPages(photos,parts,buildings,covers.chapters?{title:'Fotodokumentation',projectName:project.name,scope:scopeLines}:undefined),
   {...base,title:'Fotodokumentation'});
 }
 if(quality.length){
  toc('Qualitätsnachweise',0);
  if(covers.chapters)push([coverPage('Qualitätsnachweise',[project.name]).canvas],base);
  const addDocuments=async(documents:ConstructionDocument[],header:PageHeader,depth:number)=>{
   for(const [category,docs] of categoryGroups(documents,categories)){
    if(detail!=='compact')toc(category,depth);
    for(const doc of docs){
     if(detail==='detailed')toc(doc.name,depth+1,pages.length,false);
     push(await documentPages(doc),{...header,lines:[...(header.lines||[]),'Dateiname: '+doc.name]});
    }
   }
  };
  for(const group of quality){
   const building=group.entity;
   const buildingHeader=heading(building);
   const showBuilding=scope!=='part'||covers.buildings;
   if(showBuilding)toc(building?entityLabel(building):'Ohne Bauwerk',1);
   if(building&&covers.buildings)await putCover(building,buildingHeader,'Bauwerk');
   await addDocuments(group.documents,buildingHeader,showBuilding?2:1);
   for(const {entity:part,documents} of group.parts){
    if(!part)continue;
    const depth=showBuilding?2:1;
    const partHeader=heading(building,part);
    if(detail!=='compact'||scope==='part')toc(entityLabel(part),depth);
    if(covers.parts)await putCover(part,partHeader,'Bauteil');
    await addDocuments(documents,partHeader,depth+1);
   }
  }
 }
 if(!pages.length){toc('Dokumentation',0);push([coverPage('Dokumentation',['Für diesen Umfang sind keine Fotos oder Qualitätsnachweise vorhanden.']).canvas],base)}
 const cover=coverPage('Gesamtdokumentation',[project.name,scope!=='project'?name:'',project.contractor||'Sächsische Bau GmbH']).canvas;
 const all=[cover,...contents(rows),...pages];
 const filename=projectExportName('sbau.akte_Gesamtdokumentation_'+name.replace(/[^\p{L}\p{N}_-]/gu,'_')+'.pdf',project.shortName);
 await exportA4Canvases(all,'Gesamtdokumentation',filename,{header:page=>headers.get(page)||base});
 return all.length;
}
