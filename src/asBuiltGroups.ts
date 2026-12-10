import type {AsBuiltChange,Part} from './db';

export const changeKey=(change:AsBuiltChange)=>change.number?.trim()
 ? 'number:'+change.number.trim() : 'group:'+(change.groupId||change.id);

export function uniqueChanges(changes:AsBuiltChange[]){
 const groups=new Map<string,AsBuiltChange>();
 for(const change of changes){
  const key=changeKey(change);
  if(!groups.has(key))groups.set(key,change);
 }
 return [...groups.values()];
}

export const changePartIds=(change:AsBuiltChange)=>[...new Set([...(change.partIds||[]),change.partId].filter(Boolean))];

export function changeBuildingIds(change:AsBuiltChange,parts:Part[]){
 const partIds=changePartIds(change);
 return [...new Set([...(change.buildingIds||[]),...parts.filter(part=>partIds.includes(part.id)).map(part=>part.buildingId||'')].filter(Boolean))];
}
