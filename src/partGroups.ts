import type {Building,Part} from './db';

const collator=new Intl.Collator('de',{numeric:true,sensitivity:'base'});

export function groupParts(parts:Part[],buildings:Map<string,Building>){
 const groups=new Map<string,{id:string;name:string;parts:Part[]}>();
 for(const part of parts){
  const building=buildings.get(part.buildingId||'');
  const name=building?.name||part.building?.trim()||'';
  const id=building?.id||(name?'legacy:'+name:'unassigned');
  const group=groups.get(id)||{id,name,parts:[]};
  group.parts.push(part);
  groups.set(id,group);
 }
 for(const group of groups.values())group.parts.sort((a,b)=>collator.compare(a.name,b.name));
 return [...groups.values()].sort((a,b)=>Number(!a.name)-Number(!b.name)||collator.compare(a.name,b.name));
}
