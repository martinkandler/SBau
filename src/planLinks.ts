import type {Part,Plan,PlanArea} from './db';

export const planPartIds=(plan:Plan)=>plan.partIds??(plan.partId?[plan.partId]:[]);
export const directPlanBuildingIds=(plan:Plan)=>plan.buildingIds??(plan.buildingId?[plan.buildingId]:[]);
export function planBuildingIds(plan:Plan,parts:Part[]){
 const linked=new Set(planPartIds(plan));
 return Array.from(new Set([
  ...directPlanBuildingIds(plan),
  ...parts.flatMap(part=>linked.has(part.id)&&part.buildingId?[part.buildingId]:[]),
 ]));
}

export const planLevels=[
 ['overview','Übersichtspläne'],['building','Bauwerkspläne'],['part','Bauteilpläne'],['detail','Detailpläne'],
] as const;
export const planNameOrder=(a:{name:string},b:{name:string})=>a.name.localeCompare(b.name,'de',{numeric:true,sensitivity:'base'});

export type PlanSubject={type:'part'|'building';id:string};
export type RelatedPlan={plan:Plan;reasons:string[];inherited:boolean};

export function relatedPlans(subject:PlanSubject,plans:Plan[],parts:Part[],markers:PlanArea[]):RelatedPlan[]{
 const part=subject.type==='part'?parts.find(item=>item.id===subject.id):undefined;
 const buildingId=subject.type==='building'?subject.id:part?.buildingId;
 const members=subject.type==='building'?parts.filter(item=>item.buildingId===subject.id):[];
 const memberIds=new Set(members.map(item=>item.id));
 const marked=new Set<string>(),buildingMarked=new Set<string>(),memberMarked=new Set<string>();
 for(const marker of markers){
  if(!marker.points.length)continue;
  if(marker.entityType===subject.type&&marker.entityId===subject.id)marked.add(marker.planId);
  if(marker.entityType==='building'&&marker.entityId===buildingId)buildingMarked.add(marker.planId);
  if(marker.entityType==='part'&&memberIds.has(marker.entityId))memberMarked.add(marker.planId);
 }
 for(const item of part?[part]:members){
  if(!item.planId||item.x<0||item.y<0)continue;
  (part?marked:memberMarked).add(item.planId);
 }
 return plans.flatMap<RelatedPlan>(plan=>{
  const partIds=planPartIds(plan),buildingIds=directPlanBuildingIds(plan);
  const direct=subject.type==='part'?partIds.includes(subject.id):buildingIds.includes(subject.id);
  const reasons=[
   direct?'Direkt zugeordnet':'',
   marked.has(plan.id)?'Mit Markierung':'',
   subject.type==='building'&&(memberMarked.has(plan.id)||partIds.some(id=>memberIds.has(id)))?'Über Bauteile':'',
  ].filter(Boolean);
  if(reasons.length)return [{plan,reasons,inherited:false}];
  if(part&&buildingId&&(buildingIds.includes(buildingId)||buildingMarked.has(plan.id)))
   return [{plan,reasons:['Zum Bauwerk'],inherited:true}];
  return [];
 });
}
