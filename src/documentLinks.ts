import type {ConstructionDocument} from './db';
/** Backward-compatible association: legacy partId and new multi-assignment. */
export const documentPartIds=(d:ConstructionDocument):string[]=>Array.from(new Set([...(d.partIds||[]),...(d.partId?[d.partId]:[])]));
export const documentMatchesPart=(d:ConstructionDocument,partId:string,buildingId?:string)=>documentPartIds(d).includes(partId)||!!buildingId&&documentBuildingIds(d).includes(buildingId);
export const assignDocumentParts=(d:ConstructionDocument,ids:string[]):ConstructionDocument=>{const partIds=Array.from(new Set(ids.filter(Boolean)));return {...d,partId:partIds[0]||'',partIds};};
export const documentBuildingIds=(d:ConstructionDocument)=>Array.from(new Set([...(d.buildingIds||[]),...(d.buildingId?[d.buildingId]:[])]));
export function assignDocumentScope(d:ConstructionDocument,parts:string[],buildings:string[]):ConstructionDocument{
 const buildingIds=Array.from(new Set(buildings.filter(Boolean)));
 return {...assignDocumentParts(d,parts),buildingIds,buildingId:buildingIds[0]||undefined};
}
