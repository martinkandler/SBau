import {changePartIds} from './asBuiltGroups';
import {photoPartIds} from './photoLinks';
import {documentMatchesPart} from './documentLinks';
import {db,type Part,type PartCheck,type Photo,type ConstructionDocument,type AsBuiltChange} from './db';
export const evidence=[['photos','Fotodokumentation'],['delivery','Lieferscheine'],['quality','Prüfzeugnisse / Qualitätsnachweise'],['materials','Leistungserklärungen / CE-Nachweise'],['asbuilt','Bestandsdokumentation'],['acceptance','Abnahme / Freigabe']] as const;
export type EvidenceKey=typeof evidence[number][0];
export function detectEvidence(partId:string,photos:Photo[],documents:ConstructionDocument[],changes:AsBuiltChange[]):Set<EvidenceKey>{
 const found=new Set<EvidenceKey>();
 if(photos.some(photo=>photoPartIds(photo).includes(partId)))found.add('photos');
 if(changes.some(c=>changePartIds(c).includes(partId)))found.add('asbuilt');
 for(const d of documents.filter(d=>documentMatchesPart(d,partId))){
  const kind=d.kind.toLocaleLowerCase('de');
  if(kind==='lieferschein'||kind==='betonlieferschein')found.add('delivery');
  if(kind==='prüfprotokoll')found.add('quality');
  if(kind==='materialnachweis'||kind==='leistungserklärung'||kind==='ce-dokument')found.add('materials');
  if(kind==='abnahmeprotokoll')found.add('acceptance');
 }
 return found;
}


export function evidenceStatus(found:Set<string>,checks:PartCheck[]){
 const excluded=new Set(checks.filter(check=>check.notApplicable).map(check=>check.key));
 const applicable=evidence.filter(([key])=>!excluded.has(key));
 const done=new Set<string>(applicable.filter(([key])=>found.has(key)).map(([key])=>key));
 const required=applicable.length;
 return {done,excluded,required,count:done.size,percent:required?Math.round(done.size/required*100):100};
}

export async function saveEvidenceCheck(part:Part,key:EvidenceKey,patch:Pick<Partial<PartCheck>,'done'|'notApplicable'>){
 return db.transaction('rw',db.partChecks,async()=>{
  const existing=await db.partChecks.where('partId').equals(part.id).filter(check=>check.projectId===part.projectId&&check.key===key).first();
  const updated:PartCheck={id:part.id+':'+key,partId:part.id,projectId:part.projectId,key,done:false,note:'',...existing,...patch,updated:Date.now()};
  await db.partChecks.put(updated);
  return updated;
 });
}
