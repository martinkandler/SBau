import type {AsBuiltChange} from './db';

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
