import type {Part,Plan} from './db';

export const planPartIds=(plan:Plan)=>plan.partIds??(plan.partId?[plan.partId]:[]);
export const directPlanBuildingIds=(plan:Plan)=>plan.buildingIds??(plan.buildingId?[plan.buildingId]:[]);
export function planBuildingIds(plan:Plan,parts:Part[]){
 const linked=new Set(planPartIds(plan));
 return Array.from(new Set([
  ...directPlanBuildingIds(plan),
  ...parts.flatMap(part=>linked.has(part.id)&&part.buildingId?[part.buildingId]:[]),
 ]));
}
