import {accountingPhotos} from './captureDate';
import Invoices from './Invoices';
import {counts,isWork} from './invoice';
import {sequence,attachmentIndex,makeWord} from './handover';
import {useLoadingIndicator,withLoading} from './LoadingIndicator';
import {photoPartIds} from './photoLinks';
import AreaHeading from './AreaHeading';
import GuardedDialog,{useConfirmDiscard} from './GuardedDialog';
import {amountForQuantity,entryAmount,formatAmount,parseQuantity} from './accountingAmounts';
import {assertDraftRevision,useAccountingDraft} from './accountingDrafts';
import {lvKind} from './lvKind';
import {ExportMenu} from './EditorTools';
import {zipFiles, archiveName} from './zipExport';
import {recordedContext,appendVectorPage,safeText} from './vectorPdf';
import {PDFDocument, StandardFonts, rgb} from 'pdf-lib';
import {downloadBlob, imageFromBlob, projectExportName} from './pdfExport';
import {drawContained,printHeader,printFooter,setFieldHeader} from './printLayout';
import AccountingTreePicker,{scopeTree,planTree} from './AccountingTreePicker';
import LVPicker from './LVPicker';
import FieldSketch,{paintSketch} from './FieldSketch';
import {confirmDialog,notify,showError} from './dialogs';
import {useEffect,useRef,useState} from 'react';
import {Plus,Upload,Trash2,Search,ChevronDown,ChevronRight,Download,Save,FileText,CheckCircle,Copy,Pencil,X,ArrowRightLeft,Calculator} from 'lucide-react';
import {db,uid,type Category,type LVPosition,type Building,type Part,type Plan,type ConstructionDocument,type Photo,type AccountingSheet,type AccountingEntry,type AccountingDraft,type LVImportRecord} from './db';
import {parseCSV,parseLVTable,parseGAEB,type LVRow} from './lvImport';
import {newA4Page,exportA4Canvases} from './printLayout';
const estimateNotice='Schätzung – Menge nachrechnen';
function EntryLongText({text}:{text?:string}){
 const value=text?.trim();
 if(!value)return <small>Kein Langtext vorhanden.</small>;
 if(value.length>280||value.split('\n').length>4)return <details className="entry-long-text"><summary>Langtext</summary><p>{value}</p></details>;
 return <div className="entry-long-text"><strong>Langtext</strong><p>{value}</p></div>;
}
const fmt=(v:number)=>v.toLocaleString('de-DE',{maximumFractionDigits:2,minimumFractionDigits:2});
const dateDE=(v:string)=>v?new Date(v+'T12:00:00').toLocaleDateString('de-DE'):'–';

const today=()=>new Date().toISOString().slice(0,10);
const isHeading=(p:LVPosition)=>p.rowType==='Titel'||p.rowType==='Untertitel';
const normalizedOZ=(oz:string)=>oz.split('.').filter(Boolean).join('.');
const parentsOf=(oz:string)=>{
 const parts=normalizedOZ(oz).split('.');
 return parts.slice(1).map((_,index)=>parts.slice(0,index+1).join('.'));
};
const parseFile=async(file:File):Promise<{rows:LVRow[];warnings:string[]}>=>{if(/\.(ribx81|x81|x83|x84|xml)$/i.test(file.name))return parseGAEB(await file.text());if(/\.csv$/i.test(file.name))return parseLVTable(parseCSV(await file.text()));if(/\.xlsx$/i.test(file.name)){const XLSX=await import('xlsx');const wb=XLSX.read(await file.arrayBuffer(),{type:'array'});return parseLVTable(XLSX.utils.sheet_to_json<string[]>(wb.Sheets[wb.SheetNames[0]],{header:1,raw:false,defval:''}).map(r=>r.map(String)))}throw Error('Bitte GAEB-XML (.ribx81, .x81, .x83, .x84), Excel oder CSV auswählen')};
const searchText=(s:string)=>s.toLocaleLowerCase('de').normalize('NFKC').trim();
function PhotoThumb({photo}:{photo:Photo}){const [url,setUrl]=useState('');useEffect(()=>{const u=URL.createObjectURL(photo.annotation||photo.original);setUrl(u);return()=>URL.revokeObjectURL(u)},[photo]);return <a href={url} target="_blank" rel="noreferrer" onClick={e=>e.stopPropagation()}><img className="accounting-thumb" src={url} alt={photo.name} loading="lazy"/></a>}
function EvidencePicker({title,items,selected,onChange}:{title:string;items:{id:string;name:string;detail?:string;photo?:Photo}[];selected:string[];onChange:(ids:string[])=>void}){const [query,setQuery]=useState(''),[only,setOnly]=useState(false),[limit,setLimit]=useState(30);const matches=items.filter(i=>(!only||selected.includes(i.id))&&searchText(i.name+' '+(i.detail||'')).includes(searchText(query)));return <details className="wide accounting-picker"><summary>{title} · {selected.length} ausgewählt</summary><input aria-label={title+' suchen'} placeholder="Suchen …" value={query} onChange={e=>{setQuery(e.target.value);setLimit(30)}}/><label className="accounting-check"><input type="checkbox" checked={only} onChange={e=>{setOnly(e.target.checked);setLimit(30)}}/> Nur ausgewählte</label><div className={"accounting-results"+(items.some(i=>i.photo)?" accounting-photo-grid":"")}>{matches.slice(0,limit).map(i=><div className="accounting-result" key={i.id}><label className="accounting-check"><input type="checkbox" checked={selected.includes(i.id)} onChange={e=>onChange(e.target.checked?[...selected,i.id]:selected.filter(id=>id!==i.id))}/><span>{i.name}<small>{i.detail}</small></span></label>{i.photo&&<PhotoThumb photo={i.photo}/>}</div>)}</div><small>{Math.min(limit,matches.length)} von {matches.length} Treffern</small>{matches.length>limit&&<button type="button" onClick={()=>setLimit(n=>n+30)}>Weitere anzeigen</button>}</details>}
export type AccountingStart={projectId:string}&({partId:string;planId:string}|{positionId:string});
type PartStart=Extract<AccountingStart,{partId:string}>;
type Props={shortName?:string;projectId:string;mode:'lv'|'accounting';parts:Part[];plans:Plan[];start?:AccountingStart|null;onStartConsumed?:()=>void;onRecordPosition?:(id:string)=>void};
export default function AccountingWorkspace({shortName,projectId,mode,parts,plans,start,onStartConsumed,onRecordPosition}:Props){
 const [showInvoices,setShowInvoices]=useState(false);
 const [positions,setPositions]=useState<LVPosition[]>([]),[imports,setImports]=useState<LVImportRecord[]>([]),[sheets,setSheets]=useState<AccountingSheet[]>([]),[entries,setEntries]=useState<AccountingEntry[]>([]);
 const [kind,setKind]=useState<'Vertrag'|'Nachtrag'>('Vertrag'),[query,setQuery]=useState(''),[expandedTitles,setExpandedTitles]=useState<string[]>([]),[selected,setSelected]=useState('');
 const [preview,setPreview]=useState<{file:string;rows:LVRow[];warnings:string[]}|null>(null),[busy,setBusy]=useState(false);
 const closeImportPreview=useConfirmDiscard(()=>setPreview(null),busy);
 useLoadingIndicator(busy);
 const [sheetEditor,setSheetEditor]=useState<AccountingSheet|null>(null),[showNewSheet,setShowNewSheet]=useState(false);
 const [sheetId,setSheetId]=useState(''),[sheetName,setSheetName]=useState(''),[from,setFrom]=useState(today().slice(0,7)+'-01'),[to,setTo]=useState(today());
 const resetSheetFields=()=>{setSheetName('');setFrom(today().slice(0,7)+'-01');setTo(today())};
 const closeNewSheet=useConfirmDiscard(()=>{setShowNewSheet(false);resetSheetFields()},false,!!sheetName||from!==today().slice(0,7)+'-01'||to!==today());
 const [editing,setEditing]=useState<AccountingEntry|null>(null),[docs,setDocs]=useState<ConstructionDocument[]>([]),[photos,setPhotos]=useState<Photo[]>([]);
 const [buildings,setBuildings]=useState<Building[]>([]);
 const tradeNames=(e:AccountingEntry,categories:Category[])=>Array.from(new Set(parts.filter(p=>e.partIds.includes(p.id)).map(p=>categories.find(c=>c.id===p.categoryId)?.name).filter(Boolean))).join(", ");
 const [lvOpen,setLvOpen]=useState(false);
 const [treePicker,setTreePicker]=useState<'scope'|'plans'|null>(null);

 useEffect(()=>{void db.buildings.where('projectId').equals(projectId).toArray().then(setBuildings)},[projectId]);
 const [photoPart,setPhotoPart]=useState('');
 const [lockedPosition,setLockedPosition]=useState(false);
 const [lvTarget,setLvTarget]=useState<{positionId:string;sheetId:string;duplicates?:AccountingEntry[]}|null>(null);
 const [choosingTarget,setChoosingTarget]=useState(false);
 const [saving,setSaving]=useState(false);
 const [loaded,setLoaded]=useState(false);
 const [sketchExpanded,setSketchExpanded]=useState(false);
 const [exportReview,setExportReview]=useState<'pdf'|'zip'|'json'|null>(null)
 const [exportEntryIds,setExportEntryIds]=useState<string[]>([]);;
 const draft=useAccountingDraft(editing);
 const initialRequest=useRef<AccountingStart|null>(null);
 const openEditor=(item:AccountingEntry,saved?:AccountingEntry,restored?:AccountingDraft)=>{
  setShowInvoices(false);setLockedPosition(false);
  draft.begin(item,restored?restored.baseUpdated:saved?.updated,restored);
  setLvOpen(false);setTreePicker(null);setPhotoPart('');setSketchExpanded(false);setEditing(item);
 };
 const openSavedEntry=async(item:AccountingEntry)=>{
  try{
   const restored=await db.accountingDrafts.get(item.id);
   openEditor(restored?.entry||item,item,restored);
  }catch(error){showError(String(error))}
 };
 const discardDraft=async()=>{
  try{
   await draft.discard();
   setDrafts(previous=>previous.filter(item=>item.id!==editing?.id));
   setSketchExpanded(false);setEditing(null);
  }catch(error){showError(String(error))}
 };
 const [drafts,setDrafts]=useState<AccountingDraft[]>([]);
 const [transfer,setTransfer]=useState<{entry:AccountingEntry;mode:'copy'|'move';target:string;name:string;from:string;to:string;docs:boolean;photos:boolean;field:boolean}|null>(null);
 const [transferring,setTransferring]=useState(false);
 const planIds=(e:AccountingEntry)=>e.planIds??(e.planId?[e.planId]:[]);
 const planNames=(e:AccountingEntry)=>plans.filter(p=>planIds(e).includes(p.id)).map(p=>p.name).join(', ');
 const quantityLabel=(e:AccountingEntry)=>[e.quantityText,position(e.positionId)?.unit].filter(Boolean).join(' ');
 const refresh=async()=>{const [p,i,s,e,d,ph,recovered]=await Promise.all([db.lvPositions.where('projectId').equals(projectId).toArray(),db.lvImports.where('projectId').equals(projectId).toArray(),db.accountingSheets.where('projectId').equals(projectId).toArray(),db.accountingEntries.where('projectId').equals(projectId).toArray(),db.documents.where('projectId').equals(projectId).toArray(),db.photos.where('projectId').equals(projectId).toArray(),mode==='accounting'?db.accountingDrafts.where('projectId').equals(projectId).toArray():[]]);setDrafts(recovered.filter(draft=>s.some(sheet=>sheet.id===draft.entry.sheetId)).sort((a,b)=>b.updated-a.updated));setPositions(p.sort((a,b)=>a.oz.localeCompare(b.oz,'de',{numeric:true})));setImports(i);setSheets(s.sort((a,b)=>b.created-a.created));setEntries(e);setDocs(d);setPhotos(ph)};
 useEffect(()=>{void refresh().then(()=>setLoaded(true)).catch(error=>showError(String(error)))},[projectId,mode]);
 const current=positions.filter(p=>lvKind(p.kind)===kind);const matches=(p:LVPosition)=>[p.oz,p.text,p.longText||''].join(' ').toLowerCase().includes(query.toLowerCase());
 const titleOZs=new Set(current.filter(isHeading).map(title=>normalizedOZ(title.oz)));
 const headingTotals=new Map<string,number>();
 if(mode==='lv'){
  for(const item of current){
   if(isHeading(item)||item.archived)continue;
   const cents=amountForQuantity(item.contractQty,item.unitPrice);
   if(cents===undefined)continue;
   for(const parent of parentsOf(item.oz))headingTotals.set(parent,(headingTotals.get(parent)||0)+cents);
  }
 }
 const displayed=current.filter(p=>query.trim()?matches(p):
  parentsOf(p.oz).every(parent=>!titleOZs.has(parent)||expandedTitles.includes(parent)));
 const titleExpanded=(p:LVPosition)=>expandedTitles.includes(normalizedOZ(p.oz));
 const toggleTitle=(p:LVPosition)=>{
  const oz=normalizedOZ(p.oz);
  setExpandedTitles(previous=>previous.includes(oz)?previous.filter(key=>key!==oz):[...previous,oz]);
 };
 const currentSheet=sheets.find(s=>s.id===sheetId)||sheets[0];const sheetEntries=entries.filter(e=>e.sheetId===currentSheet?.id).sort((a,b)=>a.created-b.created);
 const positionsById=new Map(positions.map(p=>[p.id,p]));
 const position=(id:string)=>positionsById.get(id);
 const amounts=new Map(sheetEntries.map(entry=>[entry.id,entryAmount(entry,position(entry.positionId))]));
 const sheetAmount=Array.from(amounts.values()).reduce<number>((sum,cents)=>sum+(cents??0),0);
 const missingAmounts=sheetEntries.filter(entry=>isWork(entry)&&amounts.get(entry.id)===undefined).length;
 const entryLabel=(entry:AccountingEntry)=>[
  isWork(entry)?'':entry.entryType,
  ...[entry.positionId,...entry.extraPositionIds||[]].filter(Boolean).map(id=>position(id)?.oz||'Entfernte Position')
 ].filter(Boolean).join(' · ');
 const basisText=(e:AccountingEntry)=>counts(e)?({plan:'Gemäß Plan',document:'Gemäß Nachweis',formula:'Gemäß Ansatz',open:'Noch zu ermitteln',measured:'Gemessen'}[e.basis]):'';
 const editingPosition=editing?position(editing.positionId):undefined;
 const previewFile=async(f:File)=>{try{setBusy(true);const result=await parseFile(f);if(!result.rows.length)throw Error('Keine LV-Positionen erkannt');const normalized=result.rows.map(r=>({...r,kind:kind}));setPreview({file:f.name,rows:normalized,warnings:result.warnings});if(result.warnings.length)notify(result.warnings.join('\n'),'info')}catch(e){showError(String(e))}finally{setBusy(false)}};
 const applyImport=async()=>{if(!preview)return;setBusy(true);try{const existing=positions.filter(p=>lvKind(p.kind)===kind);const ids=new Map(existing.map(p=>[p.oz,p.id]));const rows=preview.rows.map(r=>({id:ids.get(r.oz)||uid(),projectId,oz:r.oz,text:r.text,unit:r.unit,contractQty:r.qty,unitPrice:r.price,kind,rowType:r.rowType,longText:r.longText} as LVPosition));const newIds=new Set(rows.map(p=>p.id));const missing=existing.filter(p=>!newIds.has(p.id));const linked=new Set([...entries.flatMap(e=>[e.positionId,...e.extraPositionIds||[]]),...parts.flatMap(p=>p.lvIds||[])]);const retained=missing.filter(p=>linked.has(p.id)).map(p=>({...p,archived:true}));await db.transaction('rw',db.lvPositions,db.lvImports,async()=>{await db.lvPositions.bulkPut([...rows.map(p=>({...p,archived:false})),...retained]);await db.lvPositions.bulkDelete(missing.filter(p=>!linked.has(p.id)).map(p=>p.id));await db.lvImports.add({id:uid(),projectId,kind,fileName:preview.file,created:Date.now(),rows:preview.rows.length})});notify(`${rows.length} LV-Zeilen übernommen. ${retained.length} verknüpfte entfallene Positionen archiviert.`);setPreview(null);await refresh()}catch(e){showError('Import fehlgeschlagen: '+String(e))}finally{setBusy(false)}};
 const removeLV=async()=>{const affected=positions.filter(p=>lvKind(p.kind)===kind);if(!(await confirmDialog(`${kind==='Vertrag'?'Hauptvertrag':'Nachtrags-LV'} löschen? Verknüpfte Positionen bleiben archiviert.`)))return;const linked=new Set([...entries.flatMap(e=>[e.positionId,...e.extraPositionIds||[]]),...parts.flatMap(p=>p.lvIds||[])]);await db.transaction('rw',db.lvPositions,db.lvImports,async()=>{await db.lvPositions.bulkPut(affected.filter(p=>linked.has(p.id)).map(p=>({...p,archived:true})));await db.lvPositions.bulkDelete(affected.filter(p=>!linked.has(p.id)).map(p=>p.id));await db.lvImports.where('projectId').equals(projectId).filter(i=>i.kind===kind).delete()});await refresh()};
 const addSheet=async()=>{
  if(!sheetName.trim()||!from||!to||from>to)throw Error('Bitte Bezeichnung und gültigen Zeitraum eingeben.');
  const now=Date.now();
  const sheet:AccountingSheet={id:uid(),projectId,name:sheetName.trim(),from,to,status:'Entwurf',created:now,updated:now};
  await db.accountingSheets.add(sheet);
  setSheets(previous=>[sheet,...previous]);
  setSheetName('');
  return sheet;
 };
 const createSheet=async()=>{
  if(choosingTarget)return;
  setChoosingTarget(true);
  try{
   const sheet=await addSheet();
   setSheetId(sheet.id);
   setShowNewSheet(false);
   if(start&&'partId' in start){newEntry(sheet,start);onStartConsumed?.()}
  }catch(error){showError(String(error))}
  finally{setChoosingTarget(false)}
 };
 const saveSheet=async()=>{if(!sheetEditor)return;const name=sheetEditor.name.trim();if(!name||!sheetEditor.from||!sheetEditor.to||sheetEditor.from>sheetEditor.to){showError('Bitte Bezeichnung und gültigen Zeitraum eingeben');return}await db.accountingSheets.update(sheetEditor.id,{name,from:sheetEditor.from,to:sheetEditor.to,updated:Date.now()});setSheetEditor(null);await refresh()};
 const deleteSheet=async()=>{if(!currentSheet)return;const count=sheetEntries.length;if(!(await confirmDialog(`Abrechnungszettel \"${currentSheet.name}\" mit ${count} Leistungseinträgen endgültig löschen? LV-Positionen und Nachweise bleiben erhalten.`)))return;await db.transaction('rw',db.accountingSheets,db.accountingEntries,async()=>{await db.accountingEntries.where('sheetId').equals(currentSheet.id).delete();await db.accountingSheets.delete(currentSheet.id)});setSheetId('');notify('Abrechnungszettel gelöscht. LV und Dokumente bleiben erhalten.');await refresh()};
 useEffect(()=>{
  if(!sketchExpanded&&!exportReview)return;
  const onKey=(event:KeyboardEvent)=>{
   if(event.key!=='Escape'||event.defaultPrevented||document.querySelector('[role=alertdialog]'))return;
   if(sketchExpanded)setSketchExpanded(false);
   else setExportReview(null);
  };
  window.addEventListener('keydown',onKey);
  return()=>window.removeEventListener('keydown',onKey);
 },[sketchExpanded,exportReview]);
 const newEntry=(sheet:AccountingSheet,context?:PartStart,positionId='')=>{
  const part=context?parts.find(p=>p.id===context.partId):undefined;
  const plan=context?plans.find(p=>p.id===context.planId):undefined;
  const now=Date.now();
  openEditor({
   id:uid(),projectId,sheetId:sheet.id,positionId,buildingIds:part?.buildingId?[part.buildingId]:[],
   partIds:part?[part.id]:[],date:today(),description:'',basis:'plan',quantityText:'',formula:'',
   planId:plan?.id||'',planIds:plan?[plan.id]:[],documentIds:[],photoIds:[],note:'',status:'Erfasst',created:now,updated:now,
  });
 };
 const proceedFromLV=async(selection:'check'|'new'|AccountingEntry='check')=>{
  if(!lvTarget||choosingTarget)return;
  setChoosingTarget(true);
  try{
   const pos=await db.lvPositions.get(lvTarget.positionId);
   if(!pos||pos.projectId!==projectId||isHeading(pos)||pos.archived)throw Error('Die LV-Position ist nicht mehr verfügbar.');
   let sheet:AccountingSheet|undefined;
   if(!lvTarget.sheetId){
    sheet=await addSheet();
   }else{
    sheet=await db.accountingSheets.get(lvTarget.sheetId);
    if(!sheet||sheet.projectId!==projectId||sheet.status==='Abgeschlossen')throw Error('Der Abrechnungszettel ist nicht zur Bearbeitung verfügbar.');
   }
   if(selection==='check'){
    const duplicates=await db.accountingEntries.where('sheetId').equals(sheet.id)
     .filter(entry=>entry.projectId===projectId&&entry.positionId===pos.id).sortBy('created');
    if(duplicates.length){setLvTarget({...lvTarget,duplicates});return}
   }
   if(typeof selection==='object'){
    const saved=await db.accountingEntries.get(selection.id);
    if(!saved||saved.projectId!==projectId||saved.sheetId!==sheet.id||saved.positionId!==pos.id){
     throw Error('Die ausgewählte Leistung ist nicht mehr vorhanden. Wähle den Zettel erneut.');
    }
    const restored=await db.accountingDrafts.get(saved.id);
    openEditor(restored?.entry||saved,saved,restored);
   }else newEntry(sheet,undefined,pos.id);
   setLockedPosition(true);
   setSheetId(sheet.id);
   setLvTarget(null);
  }catch(error){showError(String(error))}
  finally{setChoosingTarget(false)}
 };
 useEffect(()=>{
  if(mode!=='accounting'||!loaded||!start||initialRequest.current===start)return;
  initialRequest.current=start;
  if('positionId' in start){
   setLvTarget({positionId:start.positionId,sheetId:sheets.find(sheet=>sheet.status!=='Abgeschlossen')?.id||''});
   onStartConsumed?.();
   return;
  }
  const target=sheets.find(sheet=>sheet.id===sheetId&&sheet.status!=='Abgeschlossen')
   ||sheets.find(sheet=>sheet.status!=='Abgeschlossen');
  if(target){setSheetId(target.id);newEntry(target,start);onStartConsumed?.()}
  else setShowNewSheet(true);
 },[start,loaded,mode,projectId]);
 const fieldPages=async(editing:AccountingEntry)=>{
 const project=await db.projects.get(projectId),pos=position(editing.positionId),page=newA4Page(),c=page.ctx;
 const bottom=1500,hasSketch=Boolean(editing.fieldSketch?.length);
 const groups=[{title:'01 | Leistungszuordnung',rows:[['LV-Position',[entryLabel(editing),pos?.text].filter(Boolean).join(' – ')],['Bauwerke',(editing.buildingIds||[]).map(id=>buildings.find(b=>b.id===id)?.name||id).join(', ')],['Bauteile',editing.partIds.map(id=>parts.find(p=>p.id===id)?.name||id).join(', ')],['Pläne',planNames(editing)]]},{title:'02 | Ausgeführte Leistungen – Maße und Berechnung',rows:[['Berechnungsansatz',editing.formula||''],['',editing.fieldNotes||'']]}];
 const wrap=(value:string,width:number)=>{const lines:string[]=[];for(const para of value.split('\n')){let row='';for(const ch of para){if(row&&c.measureText(row+ch).width>width){lines.push(row);row=''}row+=ch}lines.push(row)}return lines};
 const categories=await db.categories.where('projectId').equals(projectId).toArray();
 const catalog=await db.appCategories.where('system').equals('component').toArray();
 const resolved=[...categories,...catalog.filter(c=>!categories.some(x=>x.id===c.id)).map(c=>({id:c.id,name:c.name,projectId,color:c.color||'',order:c.sortOrder}))];
 c.font='bold 20px Arial';const projectLines=wrap('Bauvorhaben: '+(project?.name||''),750);const metaLines=[...wrap('Feldaufmaß Nr.: '+(editing.fieldSheetNo||''),750),...wrap('Gewerk: '+(tradeNames(editing,resolved)||'–'),750)];if(projectLines.length+metaLines.length>5)throw Error('Bauvorhaben oder Gewerk zu lang für den Feldaufmaßkopf.');const top=setFieldHeader(page.canvas,[...projectLines,...metaLines]);
 let size=23;const layout=()=>{c.font=`${size}px Arial`;return groups.map(g=>({...g,rows:g.rows.filter(r=>r[1].trim()).map(([label,value])=>({label,lines:wrap(value,label?730:1070)}))}))};
 let prepared=layout();const height=()=>prepared.reduce((sum,g)=>sum+43+g.rows.reduce((n,r)=>n+r.lines.length*(size+7)+7,0),0)+64+(hasSketch?43:0);
 while(size>19&&height()+(hasSketch?300:0)>bottom-top){size--;prepared=layout()}
 if(height()+(hasSketch?300:0)>bottom-top)throw Error(`Feldaufmaß ${editing.fieldSheetNo||''}: Inhalte passen nicht lesbar auf eine A4-Seite. Bitte Texte oder Zuordnungen kürzen.`);
let y=top;const heading=(title:string)=>{c.fillStyle='#173650';c.fillRect(64,y,1112,34);c.fillStyle='#ffffff';c.font='bold 22px Arial';c.fillText(title,80,y+24);y+=43};
 const renderGroup=(g:typeof prepared[number])=>{heading(g.title);for(const r of g.rows){c.fillStyle='#53677c';c.font=`bold ${size-2}px Arial`;if(r.label)c.fillText(r.label,75,y+size,320);c.fillStyle='#172c40';c.font=`${size}px Arial`;for(const line of r.lines){c.fillText(line,r.label?410:80,y+size,r.label?730:1070);y+=size+7}c.strokeStyle='#d9e1ea';c.beginPath();c.moveTo(64,y);c.lineTo(1176,y);c.stroke();y+=7}};
 renderGroup(prepared[0]);renderGroup(prepared[1]);if(hasSketch){heading('03 | Aufmaßskizze');const h=bottom-top-height();const scale=Math.min(1112/1000,h/700);c.strokeStyle='#d9e1ea';c.strokeRect(64,y,1112,h);c.save();c.translate(64+(1112-1000*scale)/2,y+(h-700*scale)/2);c.scale(scale,scale);await paintSketch(c,editing.fieldSketch!);c.restore();y+=h}
 c.fillStyle='#edf2f6';c.fillRect(64,y,1112,54);c.fillStyle='#173650';c.font='bold 26px Arial';c.fillText('Gesamtmenge',80,y+35);c.textAlign='right';c.fillText(`${editing.quantityText} ${pos?.unit||''}`,1155,y+35,730);c.textAlign='left';
 c.strokeStyle='#83909c';c.fillStyle='#173650';c.font='bold 20px Arial';for(const [x,label] of [[64,'Aufgestellt – Auftragnehmer'],[630,'Geprüft – Auftraggeber / BÜ']] as const){c.strokeRect(x,1520,546,150);c.fillText(label,x+12,1548,520);c.beginPath();c.moveTo(x+12,1635);c.lineTo(x+534,1635);c.stroke();c.font='19px Arial';c.fillText('Datum / Unterschrift',x+12,1660);c.font='bold 20px Arial'}return [page.canvas]
 };
 const fieldEnabled=(e:AccountingEntry)=>e.fieldEnabled??Boolean(e.fieldSheetNo||e.fieldNotes||e.fieldTrade||e.fieldSketch?.length);
 const [fieldHighWater,setFieldHighWater]=useState(0);
 useEffect(()=>{void db.fieldCounters.get(projectId).then(value=>setFieldHighWater(value?.last||0))},[projectId,entries]);
 const nextFieldNo=()=>String(Math.max(fieldHighWater,0,...entries.map(e=>Number(e.fieldSheetNo)||0))+1);
 // Called inside a write transaction with the counter and accounting entries.
 const allocateFieldNo=async()=>{
  const counter=await db.fieldCounters.get(projectId);
  const projectEntries=await db.accountingEntries.where('projectId').equals(projectId).toArray();
  const last=Math.max(counter?.last||0,...projectEntries.map(e=>Number(e.fieldSheetNo)||0))+1;
  await db.fieldCounters.put({projectId,last});
  return String(last);
 };
 const persistEntry=async(entry:AccountingEntry)=>{
  if(!isWork(entry)&&!entry.description.trim()&&!entry.note.trim()&&!entry.fieldNotes?.trim()&&!entry.documentIds.length&&!entry.photoIds.length&&!planIds(entry).length)throw Error('Bitte eine Erläuterung oder Anlage ergänzen.');
  if((isWork(entry)||entry.quantityText.trim())&&parseQuantity(entry.quantityText)===undefined)throw Error('Bitte eine gültige Zuwachsmenge als Zahl eingeben, z. B. 46,76.');
  if((isWork(entry)||entry.quantityText.trim())&&entryAmount(entry,position(entry.positionId))===undefined)throw Error('Aus Zuwachsmenge und Einheitspreis lässt sich kein gültiger vrsl. Abrechnungsbetrag berechnen.');
  const pending=await draft.flush();
  return db.transaction('rw',db.accountingEntries,db.fieldCounters,db.accountingSheets,db.accountingDrafts,async()=>{
  await assertDraftRevision(entry.id,pending.revision);
  const sheet=await db.accountingSheets.get(entry.sheetId);
  if(!sheet||sheet.projectId!==projectId)throw Error('Der ausgewählte Abrechnungszettel ist nicht mehr verfügbar.');
  if(lockedPosition&&sheet.status==='Abgeschlossen')throw Error('Der Abrechnungszettel wurde inzwischen abgeschlossen.');
  const stored=await db.accountingEntries.get(entry.id);
  if(stored?.updated!==pending.baseUpdated)throw Error('Die gespeicherte Leistung wurde zwischenzeitlich geändert. Der Entwurf bleibt erhalten.');
  const enabled=fieldEnabled(entry),ids=planIds(entry);
  const item={...entry,quantityText:entry.quantityText.trim(),fieldEnabled:enabled,fieldSheetNo:stored?.fieldSheetNo||(enabled?await allocateFieldNo():undefined),
   planIds:ids,planId:ids[0]||'',updated:Date.now()};
  await db.accountingEntries.put(item);
  await db.accountingDrafts.delete(item.id);
  return item;
  });
 };
 const exportField=async()=>{
  if(!editing||!fieldEnabled(editing)||((isWork(editing)||!!editing.positionId)&&(!position(editing.positionId)||isHeading(position(editing.positionId)!)))){showError('Bitte eine gültige LV-Position auswählen.');return}
  if(saving)return;
  setSaving(true);
  try{
   const item=await persistEntry(editing);draft.begin(item,item.updated);setEditing(item);setSheetId(item.sheetId);await refresh();
   await withLoading(async()=>exportA4Canvases(await fieldPages(item),'Feldaufmaß',projectExportName(`Feldaufmass-${item.fieldSheetNo}.pdf`,shortName)));
  }catch(err){showError(String(err))}
  finally{setSaving(false)}
 };

 const matchesScope=(d:{buildingId?:string;buildingIds?:string[];partId:string;partIds?:string[]},bids:string[],pids:string[])=>{const effective=new Set([...pids,...parts.filter(p=>bids.includes(p.buildingId||'')).map(p=>p.id)]);return [...(d.buildingIds||[]),...(d.buildingId?[d.buildingId]:[])].some(id=>bids.includes(id)||parts.some(part=>effective.has(part.id)&&part.buildingId===id))||[d.partId,...(d.partIds||[])].some(id=>effective.has(id))};
 const unrestricted=editing&&!isWork(editing)&&!editing.partIds.length&&!editing.buildingIds?.length;
 const updateScope=(bids:string[],pids:string[])=>setEditing(old=>old?{...old,buildingIds:bids,partIds:pids,...(!isWork(old)?{}:{documentIds:old.documentIds.filter(id=>docs.some(d=>d.id===id&&matchesScope(d,bids,pids))),photoIds:old.photoIds.filter(id=>photos.some(p=>p.id===id&&matchesScope(p,bids,pids)))})}:old);
 const scopeNames=(e:AccountingEntry)=>[...(e.buildingIds||[]).map(id=>buildings.find(b=>b.id===id)?.name||id),...e.partIds.map(id=>parts.find(p=>p.id===id)?.name||id)].join(', ');
 const saveEntry=async()=>{if(!editing||saving)return;if(((isWork(editing)||!!editing.positionId)&&(!position(editing.positionId)||isHeading(position(editing.positionId)!)))){showError('Bitte eine gültige LV-Position auswählen.');return}setSaving(true);try{await persistEntry(editing);setSheetId(editing.sheetId);setEditing(null);notify('Leistung erfolgreich gespeichert.');await refresh()}catch(err){showError('Speichern fehlgeschlagen: '+String(err))}finally{setSaving(false)}};
 const deleteEntry=async(entry:AccountingEntry)=>{
  if(!await confirmDialog('Eintrag löschen?'))return;
  try{
   await db.transaction('rw',db.accountingEntries,db.accountingSheets,db.accountingDrafts,async()=>{
    await db.accountingEntries.delete(entry.id);
    await db.accountingDrafts.delete(entry.id);
    await db.accountingSheets.update(entry.sheetId,{updated:Date.now()});
   });
   await refresh();
  }catch(error){showError(String(error))}
 };
 const setSheetStatus=async(status:AccountingSheet['status'])=>{if(!currentSheet)return;await db.accountingSheets.update(currentSheet.id,{status,updated:Date.now()});await refresh()};
 const openTransfer=(entry:AccountingEntry,mode:'copy'|'move')=>setTransfer({entry,mode,target:'new',name:'',from:today().slice(0,7)+'-01',to:today(),docs:false,photos:false,field:false});
 const applyTransfer=async()=>{
  if(!transfer||transferring)return;
  const t=transfer,now=Date.now();
  if(t.target==='new'&&(!t.name.trim()||!t.from||!t.to||t.from>t.to)){
   showError('Bitte Bezeichnung und gültigen Zeitraum eingeben.');return;
  }
  setTransferring(true);
  try{
   const targetId=t.target==='new'?uid():t.target;
   await db.transaction('rw',db.accountingSheets,db.accountingEntries,db.accountingDrafts,db.fieldCounters,async()=>{
    const source=await db.accountingEntries.get(t.entry.id);
    if(!source||source.projectId!==projectId||source.sheetId!==t.entry.sheetId)throw Error('Die Leistung wurde zwischenzeitlich geändert oder verschoben.');
    const sourceSheet=await db.accountingSheets.get(source.sheetId);
    if(!sourceSheet)throw Error('Der bisherige Abrechnungszettel fehlt.');
    const target:AccountingSheet|undefined=t.target==='new'?
     {id:targetId,projectId,name:t.name.trim(),from:t.from,to:t.to,status:'Entwurf',created:now,updated:now}:
     await db.accountingSheets.get(targetId);
    if(!target||target.projectId!==projectId||target.id===source.sheetId||target.status==='Abgeschlossen')throw Error('Ungültiger Zielzettel.');
    if(t.target==='new')await db.accountingSheets.add(target);
    else await db.accountingSheets.update(target.id,{updated:now});
    if(t.mode==='move'){
     if(await db.accountingDrafts.get(source.id))throw Error('Bitte zuerst die offenen Änderungen an der Leistung speichern oder verwerfen.');
     await db.accountingEntries.update(source.id,{sheetId:target.id,fieldSheetNo:source.fieldSheetNo||(fieldEnabled(source)?await allocateFieldNo():undefined),updated:now});
     const item=position(source.positionId);
     await db.accountingSheets.update(sourceSheet.id,{updated:now,transfers:[...(sourceSheet.transfers||[]),{
      entryId:source.id,position:item?.oz||'',description:source.description||item?.text||'Leistung',
      targetSheetId:target.id,targetSheetName:target.name,date:now
     }]});
    }else{
     await db.accountingEntries.add({...source,id:uid(),sheetId:target.id,sourceEntryId:undefined,date:today(),
      quantityText:'',estimated:false,formula:'',status:'Erfasst',documentIds:t.docs?source.documentIds:[],photoIds:t.photos?source.photoIds:[],
      fieldEnabled:t.field&&fieldEnabled(source),fieldSheetNo:t.field&&fieldEnabled(source)?await allocateFieldNo():undefined,
      fieldTrade:t.field?source.fieldTrade:undefined,fieldNotes:t.field?source.fieldNotes:undefined,
      fieldSketch:t.field?source.fieldSketch:undefined,created:now,updated:now});
    }
   });
   setTransfer(null);setSheetId(targetId);await refresh();
   notify(t.mode==='copy'?'Leistung dupliziert. Bitte neue Zuwachsmenge erfassen.':'Leistung in den Zielzettel verschoben.');
  }catch(error){showError('Übertragung fehlgeschlagen: '+String(error))}
  finally{setTransferring(false)}
 };
 const openExport=(format:'pdf'|'zip'|'json')=>{
  setExportEntryIds(sheetEntries.map(entry=>entry.id));
  setExportReview(format);
 };
 const selectedExportEntries=sheetEntries.filter(entry=>exportEntryIds.includes(entry.id));
 const exportAmount=selectedExportEntries.reduce((sum,entry)=>sum+(amounts.get(entry.id)??0),0);
 const missingAttachments=(entry:AccountingEntry)=>[
  ...planIds(entry).filter(id=>!plans.some(plan=>plan.id===id&&plan.blob?.size)).map(id=>({type:'plan' as const,id,label:'Plan'})),
  ...entry.documentIds.filter(id=>!docs.some(doc=>doc.id===id&&doc.original?.size)).map(id=>({type:'document' as const,id,label:'Nachweis'})),
  ...entry.photoIds.filter(id=>!photos.some(photo=>photo.id===id&&photo.original?.size)).map(id=>({type:'photo' as const,id,label:'Foto'})),
 ];
 const reviewRows=exportReview?sheetEntries.map(entry=>{
  const item=position(entry.positionId);
  const missing=missingAttachments(entry);
  const validQuantity=parseQuantity(entry.quantityText)!==undefined;
  const problems:string[]=[];
  const invalid=(isWork(entry)||!!entry.positionId)&&(!item||isHeading(item));
  if(invalid)problems.push('LV-Position fehlt');
  if(isWork(entry)){
  if(!(entry.quantityText||'').trim())problems.push('Menge fehlt');
  else if(!validQuantity)problems.push('Mengenformat prüfen');
  else if(item&&!isHeading(item)&&amounts.get(entry.id)===undefined)problems.push('Vrsl. Abrechnungsbetrag nicht berechenbar');
  if(!item?.unit?.trim())problems.push('Einheit fehlt');}
  if(fieldEnabled(entry)&&!entry.fieldSheetNo)problems.push('Feldaufmaßnummer fehlt');
  if(missing.length)problems.push(...missing.map(link=>link.label+' nicht verfügbar'));
  const attachments=[
   ...plans.filter(plan=>planIds(entry).includes(plan.id)).map(plan=>'Plan: '+plan.name),
   ...docs.filter(doc=>entry.documentIds.includes(doc.id)).map(doc=>'Nachweis: '+doc.name),
   ...photos.filter(photo=>entry.photoIds.includes(photo.id)).map(photo=>'Foto: '+photo.name),
  ];
  return {entry,item,problems,attachments,blocked:invalid||missing.length>0};
 }):[];
 const exportPDF=async(exportEntries:AccountingEntry[],asZip=false)=>{if(!currentSheet)return;setBusy(true);try{
 const output=await PDFDocument.create();const font=await output.embedFont(StandardFonts.Helvetica);const pages:HTMLCanvasElement[]=[];let page=newA4Page(),y=210;
 const addCanvas=async(c:HTMLCanvasElement,title=`Abrechnungszettel – ${currentSheet.name}`)=>{const ctx=recordedContext(c);await printHeader(ctx,title,0,0);printFooter(ctx);await appendVectorPage(output,c)};
 const widths=[160,410,190,350],left=64,bottom=1650,lineHeight=27;
 type CellLine={text:string;bold?:boolean;rule?:boolean};
 const wrap=(text:string,width:number,bold=false):CellLine[]=>{page.ctx.font=`${bold?'bold ':''}19px Arial`;const result:CellLine[]=[];for(const paragraph of text.split('\n')){let row='';for(const word of paragraph.split(/\s+/)){if(!word)continue;if(row&&page.ctx.measureText(row+' '+word).width>width){result.push({text:row,bold});row=''}for(const char of (row?' ':'')+word){if(row&&page.ctx.measureText(row+char).width>width){result.push({text:row,bold});row=''}row+=char}}result.push({text:row,bold})}return result};
 const sections=(items:[string,string][],width:number):CellLine[]=>{const result:CellLine[]=[];for(const [label,value] of items){if(!value.trim())continue;if(result.length)result.push({text:'',rule:true});if(label)result.push(...wrap(label,width,true));result.push(...wrap(value,width,!label))}return result};
 const header=()=>{const c=page.ctx;c.fillStyle='#172c40';c.font='22px Arial';c.fillText(`${currentSheet.name} · ${dateDE(currentSheet.from)} bis ${dateDE(currentSheet.to)}`,left,205,1110);c.font='bold 20px Arial';c.fillText('Vrsl. Summe der Übergabe (netto): '+formatAmount(exportEntries.reduce((sum,entry)=>sum+(amounts.get(entry.id)??0),0)),left,232,1110);y=250;let x=left;['HLV/NT Pos.','Bauteil / Erläuterung','Menge / vrsl. Betrag netto','Plan / Anlage'].forEach((label,i)=>{c.fillStyle='#edf2f6';c.fillRect(x,y,widths[i],50);c.strokeStyle='#b8c5d0';c.strokeRect(x,y,widths[i],50);c.fillStyle='#172c40';c.font='bold 18px Arial';c.fillText(label,x+9,y+31,widths[i]-18);x+=widths[i]});y+=50};
 const fresh=()=>{pages.push(page.canvas);page=newA4Page();header()};
 const row=(cells:CellLine[][])=>{const count=Math.max(1,...cells.map(c=>c.length));let offset=0;const fullHeight=count*lineHeight+20;if(fullHeight<=bottom-300&&y+fullHeight>bottom)fresh();while(offset<count){let capacity=Math.floor((bottom-y-20)/lineHeight);if(capacity<1){fresh();capacity=Math.floor((bottom-y-20)/lineHeight)}const take=Math.min(capacity,count-offset),height=take*lineHeight+20;let x=left;cells.forEach((lines,i)=>{const c=page.ctx;c.strokeStyle='#b8c5d0';c.strokeRect(x,y,widths[i],height);lines.slice(offset,offset+take).forEach((l,j)=>{const baseline=y+29+j*lineHeight;if(l.rule){c.strokeStyle='#d6dce4';c.beginPath();c.moveTo(x+9,baseline-12);c.lineTo(x+widths[i]-9,baseline-12);c.stroke()}else{c.font=`${l.bold?'bold ':''}19px Arial`;c.fillStyle='#172c40';c.fillText(l.text,x+9,baseline,widths[i]-18)}});x+=widths[i]});y+=height;offset+=take;if(offset<count)fresh()}};
 header();
 for(const [i,e] of exportEntries.entries()){row([wrap(sequence(i+1)+' · '+entryLabel(e),widths[0]-18,true),sections([['Bauwerke',(e.buildingIds||[]).map(id=>buildings.find(b=>b.id===id)?.name||id).join(', ')],['Bauteile',e.partIds.map(id=>parts.find(p=>p.id===id)?.name||id).join(', ')],['Erläuterungen',e.description||'']],widths[1]-18),wrap(((e.quantityText?quantityLabel(e):'')||basisText(e))+'\n'+(amounts.get(e.id)===undefined?'–':formatAmount(amounts.get(e.id)!)),widths[2]-18),sections([['',e.estimated?estimateNotice:''],['Pläne',planNames(e)],['Hinweise',e.note||'']],widths[3]-18)])}
 pages.push(page.canvas);for(const c of pages)await addCanvas(c);
 if(asZip){
 const files:{path:string;blob:Blob}[]=[];const references:{title:string;path:string}[]=[];
 for(const [i,e] of exportEntries.entries()){
 const prefix=sequence(i+1)+' · '+entryLabel(e);
 const folder=sequence(i+1)+'_'+archiveName(entryLabel(e).slice(0,64),'');
 let index=0;
 const add=(category:string,name:string,blob:Blob,mime:string)=>{
  const filename=archiveName(projectExportName(name,shortName),mime);
  const path=folder+'/'+sequence(i+1)+'.'+sequence(++index)+'_'+category+'_'+filename;
  files.push({path,blob});references.push({title:prefix,path});
 };
 for(const id of planIds(e)){const p=plans.find(x=>x.id===id);if(!p)throw Error('Zugeordneter Plan fehlt: '+id);add('Plan',p.name,p.blob,p.mime)}
 for(const id of e.documentIds){const d=docs.find(x=>x.id===id);if(!d)throw Error('Zugeordneter Nachweis fehlt: '+id);add('Nachweis',d.name,d.original,d.mime)}
 for(const id of e.photoIds){const p=photos.find(x=>x.id===id);if(!p)throw Error('Zugeordnetes Foto fehlt: '+id);add('Foto',p.name,p.original,p.original.type)}
 if(fieldEnabled(e)){const no=e.fieldSheetNo||String(exportEntries.slice(0,i+1).filter(fieldEnabled).length);const field=await PDFDocument.create();const canvases=await fieldPages({...e,fieldSheetNo:no});for(const [j,c] of canvases.entries()){const ctx=recordedContext(c);await printHeader(ctx,'Feldaufmaß',j+1,canvases.length);printFooter(ctx);await appendVectorPage(field,c)}add('Aufmaß','Feldaufmaß_'+no+'.pdf',new Blob([new Uint8Array(await field.save())],{type:'application/pdf'}),'application/pdf')}
 }
 await attachmentIndex(output,references);
 const word=await makeWord((await db.projects.get(projectId))?.name||'',currentSheet.name,dateDE(currentSheet.from)+' bis '+dateDE(currentSheet.to),
  exportEntries.map((e,i)=>({
   title:sequence(i+1)+' · '+entryLabel(e)+' '+(position(e.positionId)?.text||''),scope:scopeNames(e),description:e.description,
   qty:e.quantityText?quantityLabel(e):'',amount:amounts.get(e.id)===undefined?'–':formatAmount(amounts.get(e.id)!),
   note:e.note,plans:planNames(e),estimate:e.estimated?estimateNotice:'',field:fieldEnabled(e)?[e.fieldSheetNo,e.fieldNotes].filter(Boolean).join(' – '):'',basis:basisText(e)
  })),references,formatAmount(exportAmount));
 const all=output.getPages();all.forEach((p,i)=>p.drawText(`${i+1} / ${all.length}`,{x:p.getWidth()-65,y:10,size:9,font}));const base=projectExportName('Abrechnungszettel_'+archiveName(currentSheet.name,''),shortName);files.unshift({path:base+'.docx',blob:word},{path:base+'.pdf',blob:new Blob([new Uint8Array(await output.save())],{type:'application/pdf'})});downloadBlob(await zipFiles(files),base+'.zip');return;
 }
 const indexStart=output.getPageCount();const indexRows:{title:string;page:number}[]=[];
 const section=async(title:string)=>{indexRows.push({title,page:output.getPageCount()})};
 const appendImage=async(blob:Blob,title:string)=>{const img=await imageFromBlob(blob);const c=newA4Page();c.ctx.font='23px Arial';c.ctx.fillStyle='#173650';c.ctx.fillText(title,65,205,1100);drawContained(c.ctx,img,img.naturalWidth,img.naturalHeight,240,1650);await addCanvas(c.canvas)};
 const appendAttachment=async(blob:Blob,mime:string,name:string)=>{
  if(mime==='application/pdf'||/\.pdf$/i.test(name)){
   const original=await PDFDocument.load(await blob.arrayBuffer());
   for(const copied of await output.copyPages(original,original.getPageIndices()))output.addPage(copied);
  }else await appendImage(blob,name);
 };
 for(const [i,e] of exportEntries.entries()){
  const prefix=sequence(i+1)+' · '+entryLabel(e);
  if(fieldEnabled(e)){
   const number=e.fieldSheetNo||String(exportEntries.slice(0,i+1).filter(fieldEnabled).length);
   await section(prefix+' – Feldaufmaß Nr. '+number);
   for(const c of await fieldPages({...e,fieldSheetNo:number}))await addCanvas(c,'Feldaufmaß');
  }
  for(const plan of plans.filter(plan=>planIds(e).includes(plan.id))){
   await section(prefix+' – Plan: '+plan.name);await appendAttachment(plan.blob,plan.mime,plan.name);
  }
  for(const doc of docs.filter(doc=>e.documentIds.includes(doc.id))){
   await section(prefix+' – Nachweis: '+doc.name);await appendAttachment(doc.original,doc.mime,doc.name);
  }
  for(const photo of photos.filter(photo=>e.photoIds.includes(photo.id))){
   await section(prefix+' – Foto: '+photo.name);await appendImage(photo.annotation||photo.original,photo.name);
  }
 }
 const indexCount=Math.max(1,Math.ceil(indexRows.length/32));for(let n=0;n<indexCount;n++){const ip=output.insertPage(indexStart+n,[595.28,841.89]);ip.drawText('Anlagenverzeichnis',{x:40,y:790,size:20,font});ip.drawText('Anlage / Bezeichnung',{x:40,y:755,size:11,font});ip.drawText('Seite',{x:515,y:755,size:11,font});indexRows.slice(n*32,(n+1)*32).forEach((r,i)=>{const y=730-i*21;let title=safeText(r.title,font);while(font.widthOfTextAtSize(title,11)>460)title=title.slice(0,-2)+'…';ip.drawText(title,{x:40,y,size:11,font});ip.drawText(String(r.page+indexCount+1),{x:525,y,size:11,font})})}
 const all=output.getPages();all.forEach((p,i)=>p.drawText(`${i+1} / ${all.length}`,{x:Math.max(10,p.getWidth()-65),y:10,size:9,font,color:rgb(.2,.2,.2)}));downloadBlob(new Blob([new Uint8Array(await output.save())],{type:'application/pdf'}),projectExportName(`Abrechnungszettel_${currentSheet.name.replace(/[^a-z0-9-]/gi,'_')}.pdf`,shortName))
 }catch(e){showError((asZip?'ZIP: ':'PDF: ')+String(e))}finally{setBusy(false)}};
 const exportJSON=(exportEntries:AccountingEntry[])=>{if(!currentSheet)return;downloadBlob(new Blob([JSON.stringify({format:'sbau.akte-0.38',sheet:{...currentSheet,transfers:undefined},entries:exportEntries,positions:positions.filter(p=>exportEntries.some(e=>e.positionId===p.id||e.extraPositionIds?.includes(p.id)))},null,2)],{type:'application/json'}),projectExportName(`Abrechnungszettel_${currentSheet.id}.json`,shortName))};
 return <section className="section accounting-v038">
 {mode==='accounting'&&<div className="ar-controls ar-tabs">
  <button className={!showInvoices?'primary':''} onClick={()=>setShowInvoices(false)}>Abrechnungszettel</button>
  <button className={showInvoices?'primary':''} onClick={()=>setShowInvoices(true)}>Abschlagsrechnungen</button>
 </div>}
 {mode==='accounting'&&showInvoices?<Invoices key={projectId} projectId={projectId} positions={positions} entries={entries} sheets={sheets} reload={refresh} shortName={shortName}/>:mode==='lv'?<><div className="accounting-heading"><div><AreaHeading area="Leistungsverzeichnis"/><p>Schreibgeschützte Vertragsgrundlage. Hauptvertrag und Nachträge getrennt importieren, durchsuchen und ersetzen.</p></div></div>
 <div className="billing-actions"><button className={kind==='Vertrag'?'primary':''} onClick={()=>{setKind('Vertrag');setExpandedTitles([]);setQuery('')}}>Hauptvertrag</button><button className={kind==='Nachtrag'?'primary':''} onClick={()=>{setKind('Nachtrag');setExpandedTitles([]);setQuery('')}}>Nachträge (99.*)</button><label className="accounting-upload"><Upload size={16}/> {busy?'Einlesen …':'LV importieren / ersetzen'}<input type="file" accept=".ribx81,.x81,.x83,.x84,.xml,.xlsx,.csv" hidden onChange={e=>{const f=e.target.files?.[0];if(f)void previewFile(f);e.target.value=''}}/></label><button className="danger" onClick={()=>void removeLV()}><Trash2 size={16}/> LV löschen</button></div>
 <p className="accounting-meta">{imports.filter(i=>i.kind===kind).sort((a,b)=>b.created-a.created).slice(0,1).map(i=>`Letzter Import: ${i.fileName} · ${new Date(i.created).toLocaleString('de-DE')}`)[0]||'Noch kein Import'} · {current.filter(p=>!isHeading(p)&&!p.archived).length} Positionen</p>
 <label className="accounting-search"><Search size={17}/><input placeholder="OZ, Kurztext oder Langtext durchsuchen …" value={query} onChange={e=>setQuery(e.target.value)}/></label>
 <div className="accounting-lv-list">{displayed.map(p=>{
  const heading=isHeading(p);
  const expanded=heading&&titleExpanded(p);
  const type=p.rowType==='Titel'?'title':p.rowType==='Untertitel'?'subtitle':'position';
  const Icon=heading?(expanded?ChevronDown:ChevronRight):FileText;
  return <div key={p.id} className={'accounting-lv-row lv-'+type+(heading?' heading':'')}>
   <button type="button" aria-expanded={heading?expanded:undefined} onClick={()=>heading?toggleTitle(p):setSelected(selected===p.id?'':p.id)}>
    <Icon className="lv-row-icon" size={16} aria-hidden="true"/>
    <span className="lv-row-description">
     <strong className="lv-row-oz">{p.oz}</strong>
     <span>{p.text}</span>
    </span>
    <span className="lv-row-details">
     {heading&&<strong className="lv-group-total" title="Summe der Positionsgesamtpreise netto">{formatAmount(headingTotals.get(normalizedOZ(p.oz))||0)}</strong>}
     {!heading&&<small>{p.contractQty} {p.unit} · EP {fmt(p.unitPrice)} €</small>}
     {p.archived&&<em>Archiviert</em>}
    </span>
   </button>
   {selected===p.id&&!heading&&<div className="accounting-detail">
    <strong>Langtext</strong><p>{p.longText||'Kein Langtext vorhanden'}</p><p>Vertragssumme Position: {fmt(p.contractQty*p.unitPrice)} € netto</p>
    {!p.archived&&<button type="button" className="primary" onClick={()=>onRecordPosition?.(p.id)}><Calculator size={16}/> Position abrechnen</button>}
   </div>}
  </div>;
 })}{!displayed.length&&<p>Keine passenden Positionen vorhanden.</p>}</div>
 {preview&&<div className="accounting-preview"><h3>Importvorschau: {preview.file}</h3><p>{preview.rows.filter(r=>r.rowType==='Position').length} Positionen · {preview.rows.filter(r=>r.rowType!=='Position').length} Titel/Untertitel · {preview.warnings.length} Hinweise</p>{preview.warnings.length>0&&<button type="button" onClick={()=>notify(preview.warnings.join('\n'))}>Importhinweise anzeigen</button>}<p><strong>Ersetzen:</strong> Bestehende OZ bleiben mit ihren Leistungsmeldungen verknüpft. Entfernte, noch referenzierte Positionen werden archiviert.</p><button onClick={()=>void closeImportPreview()}>Abbrechen</button><button className="primary" disabled={busy} onClick={()=>void applyImport()}><CheckCircle size={16}/> Import bestätigen</button></div>}
 </>:<><div className="accounting-heading"><div><AreaHeading area="Abrechnung">Abrechnungsvorbereitung</AreaHeading><p>Fortlaufender Abrechnungszettel als Zuarbeit für iTWO – keine Abschlagsrechnung.</p><p>Das endgültige Aufmaß kann Mengen und Abrechnungsbeträge verändern.</p></div></div>
 <div className="accounting-sheet-panel"><div className="accounting-panel-title"><div><h3>Abrechnungszettel</h3><p>Zeitraum auswählen, Leistungen erfassen und zur Abrechnung übergeben.</p></div><button className="primary" onClick={()=>{if(showNewSheet)void closeNewSheet();else setShowNewSheet(true)}}><Plus size={16}/> Neuer Zettel</button></div>
 <div className="accounting-sheet-select"><label>Aktiver Abrechnungszettel<select value={currentSheet?.id||''} onChange={e=>setSheetId(e.target.value)}><option value="">Abrechnungszettel auswählen</option>{sheets.map(s=><option key={s.id} value={s.id}>{s.name} ({dateDE(s.from)}–{dateDE(s.to)})</option>)}</select></label><span>{sheets.length} Zettel im Projekt</span></div>
 {showNewSheet&&<div className="accounting-new-sheet"><label>Bezeichnung<input placeholder="z. B. Abrechnung November 2026" value={sheetName} onChange={e=>setSheetName(e.target.value)}/></label><label>Von<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>Bis<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label><button className="primary" disabled={choosingTarget} onClick={()=>void createSheet()}><Plus size={16}/> Anlegen</button></div>}
 </div>
 {drafts.length>0&&<details className="accounting-sheet-panel">
  <summary>Wiederherstellbare Leistungsentwürfe ({drafts.length})</summary>
  <ul className="dash-list">{drafts.map(restored=><li className="dash-draft" key={restored.id}>
   <div><strong>{position(restored.entry.positionId)?.text||'Leistung ohne LV-Position'}</strong>
    <small>{sheets.find(sheet=>sheet.id===restored.entry.sheetId)?.name}</small></div>
   <button type="button" onClick={()=>{setSheetId(restored.entry.sheetId);openEditor(restored.entry,undefined,restored)}}>Entwurf öffnen</button>
  </li>)}</ul>
 </details>}
 {currentSheet&&<><div className="accounting-sheet-panel"><div className="accounting-panel-title"><div><h3>{currentSheet.name}</h3><p>{dateDE(currentSheet.from)} – {dateDE(currentSheet.to)} · {sheetEntries.length} Leistungen · {currentSheet.status}</p></div><div className="accounting-sheet-controls"><button onClick={()=>setSheetEditor({...currentSheet})}><Pencil size={16}/> Zettel bearbeiten</button><button className="danger" onClick={()=>void deleteSheet()}><Trash2 size={16}/> Löschen</button></div></div><div className="accounting-actions"><button className="primary" onClick={()=>newEntry(currentSheet)}><Plus size={16}/> Leistung ergänzen</button><button onClick={()=>openExport('pdf')} disabled={busy}><Download size={16}/> PDF-Zuarbeit</button><button onClick={()=>openExport('zip')} disabled={busy}><Download size={16}/> ZIP-Export</button><button disabled={busy} onClick={()=>openExport('json')}><Download size={16}/> Datenexport</button><label>Status <select aria-label="Status Abrechnungszettel" value={currentSheet.status} onChange={e=>void setSheetStatus(e.target.value as AccountingSheet['status'])}><option value="Entwurf">In Bearbeitung</option><option value="Übergeben">An Abrechner übergeben</option><option value="Abgeschlossen">Abgeschlossen</option></select></label></div></div>
  <div className="billing-total">
   <div><span>Vrsl. Gesamtsumme (netto)</span><strong>{formatAmount(sheetAmount)}</strong></div>
   {missingAmounts>0&&<small>{missingAmounts} {missingAmounts===1?'Leistung ohne berechenbaren Betrag':'Leistungen ohne berechenbaren Betrag'}</small>}
  </div>
  <div className="billing-table-scroll"><table className="billing-table billing-sheet-table">
  <colgroup><col className="billing-col-position"/><col/><col className="billing-col-quantity"/><col className="billing-col-amount"/><col/><col className="billing-col-actions"/></colgroup>
  <thead><tr><th>HLV/NT-Pos.</th><th>Bauteil / Erläuterung</th><th>Zuwachsmenge / Grundlage</th><th className="billing-amount">Vrsl. Abrechnungsbetrag (netto)</th><th>Plan / Anlage</th><th>Aktionen</th></tr></thead><tbody>{sheetEntries.map(e=>{return <tr key={e.id}><td><span className={e.entryType&&e.entryType!=="Leistung"?"billing-position-number multiple":"billing-position-number"}>{entryLabel(e)}</span></td><td>{scopeNames(e)}<div>{e.description}</div></td><td>{(e.quantityText?quantityLabel(e):'')||basisText(e)}{e.estimated&&<small className="billing-estimate">{estimateNotice}</small>}</td><td className="billing-amount">{amounts.get(e.id)===undefined?'–':formatAmount(amounts.get(e.id)!)}</td><td>{[planNames(e),e.documentIds.length?e.documentIds.length+' Dokument(e)':'',e.photoIds.length?e.photoIds.length+' Foto(s)':''].filter(Boolean).join(' · ')}<div>{e.note}</div></td><td><button onClick={()=>openSavedEntry(e)}>Bearbeiten</button><button title="Leistung duplizieren" onClick={()=>openTransfer(e,'copy')}><Copy size={15}/> Duplizieren</button><button title="In nächsten Abrechnungszettel verschieben" onClick={()=>openTransfer(e,'move')}><ArrowRightLeft size={15}/> Verschieben</button><button title="Eintrag löschen" onClick={()=>void deleteEntry(e)}><Trash2 size={15}/></button></td></tr>})}</tbody></table></div>{!sheetEntries.length&&<p>Noch keine Leistungen erfasst. Du kannst im Laufe des Abrechnungszeitraums jederzeit Positionen ergänzen.</p>}
  {!!currentSheet.transfers?.length&&<details className="accounting-transfers">
   <summary>Verschobene Leistungen ({currentSheet.transfers.length})</summary>
   <ul>{[...currentSheet.transfers].reverse().map(transfer=><li key={transfer.entryId+':'+transfer.date}>
    {transfer.position&&<strong>{transfer.position} · </strong>}{transfer.description}
    <small> Verschoben am {new Date(transfer.date).toLocaleDateString('de-DE')} in {sheets.find(sheet=>sheet.id===transfer.targetSheetId)?.name||transfer.targetSheetName}</small>
   </li>)}</ul>
  </details>}
 </>}
 {sheetEditor&&<GuardedDialog value={sheetEditor} onDiscard={()=>setSheetEditor(null)}>{requestClose=><div className="modal small" role="dialog" aria-modal="true" aria-label="Abrechnungszettel bearbeiten" onClick={e=>e.stopPropagation()}><div className="modal-head"><h2>Abrechnungszettel bearbeiten</h2><button className="modal-close-x" title="Schließen" aria-label="Schließen" onClick={requestClose}><X size={20}/></button></div><label>Bezeichnung<input value={sheetEditor.name} onChange={e=>setSheetEditor({...sheetEditor,name:e.target.value})}/></label><label>Zeitraum von<input type="date" value={sheetEditor.from} onChange={e=>setSheetEditor({...sheetEditor,from:e.target.value})}/></label><label>Zeitraum bis<input type="date" value={sheetEditor.to} onChange={e=>setSheetEditor({...sheetEditor,to:e.target.value})}/></label><div className="modal-actions"><button className="primary" onClick={()=>void saveSheet()}><Save size={16}/> Änderungen speichern</button></div></div>}</GuardedDialog>}
 {exportReview&&currentSheet&&<div className="modalback" onClick={()=>setExportReview(null)}><div className="modal accounting-review" role="dialog" aria-modal="true" aria-label="Leistungen zur Übergabe auswählen" onClick={event=>event.stopPropagation()}>
  <div className="modal-head"><h2>Leistungen zur Übergabe auswählen</h2><button className="modal-close-x" aria-label="Schließen" onClick={()=>setExportReview(null)}><X size={20}/></button></div>
  <p>{currentSheet.name} · {selectedExportEntries.length} von {reviewRows.length} Leistungen · vrsl. {formatAmount(exportAmount)} netto</p>
  <div className="accounting-actions"><button type="button" onClick={()=>setExportEntryIds(sheetEntries.map(entry=>entry.id))}>Alle auswählen</button>
   <button type="button" onClick={()=>setExportEntryIds([])}>Auswahl leeren</button></div>
  <p>Abgewählte Leistungen bleiben auf diesem Zettel. Über „Verschieben“ kannst du sie separat übertragen.</p>
  <div className="accounting-review-table"><table className="billing-table"><thead><tr><th>Übergabe</th><th>OZ / Leistung</th><th>Menge</th><th>Einheit</th><th className="billing-amount">Vrsl. Betrag netto</th><th>Feldaufmaß</th><th>Anlagen / Prüfung</th><th>Aktion</th></tr></thead><tbody>
   {reviewRows.map(({entry,item,problems,attachments,blocked})=><tr key={entry.id}>
    <td><input type="checkbox" aria-label={`Leistung ${item?.oz||''} ${entry.description||item?.text||''} auswählen`} checked={exportEntryIds.includes(entry.id)} onChange={event=>{
     const checked=event.target.checked;
     setExportEntryIds(ids=>checked?[...ids,entry.id]:ids.filter(id=>id!==entry.id));
    }}/></td>
    <td><strong className={entry.entryType&&entry.entryType!=="Leistung"?"billing-position-number multiple":"billing-position-number"}>{entryLabel(entry)}</strong><br/>{item?.text||entry.description||'Leistung'}{item?.text&&entry.description&&<small className="accounting-review-description">{entry.description}</small>}</td>
    <td>{(entry.quantityText||'').trim()||'–'}{entry.estimated&&<small className="billing-estimate">{estimateNotice}</small>}</td><td>{item?.unit||'–'}</td>
    <td className="billing-amount">{amounts.get(entry.id)===undefined?'–':formatAmount(amounts.get(entry.id)!)}</td>
    <td>{fieldEnabled(entry)?entry.fieldSheetNo||'Fehlt':'–'}</td>
    <td>{planIds(entry).length} Pläne · {entry.documentIds.length} Nachweise · {entry.photoIds.length} Fotos
      {attachments.length>0&&<details><summary>Anlagen anzeigen</summary><ul>{attachments.map((attachment,index)=><li key={index}>{attachment}</li>)}</ul></details>}
      {!!problems.length&&<ul className="accounting-review-issues">{problems.map((problem,index)=><li key={index}>{problem}</li>)}</ul>}
      {blocked&&<strong>Vor dem Export korrigieren</strong>}
    </td>
    <td><button type="button" onClick={()=>{setExportReview(null);void openSavedEntry(entry)}}>Bearbeiten</button></td>
   </tr>)}
  </tbody></table></div>
  {!reviewRows.length&&<p>Dieser Abrechnungszettel enthält noch keine Leistungen.</p>}
  <div className="modal-actions"><button type="button" onClick={()=>setExportReview(null)}>Abbrechen</button>
   <button className="primary" type="button" disabled={busy||!selectedExportEntries.length||(exportReview!=='json'&&reviewRows.some(row=>row.blocked&&exportEntryIds.includes(row.entry.id)))} onClick={()=>{
    const format=exportReview;setExportReview(null);
    if(format==='json')exportJSON(selectedExportEntries);else void exportPDF(selectedExportEntries,format==='zip');
   }}>{exportReview==='json'?'Daten exportieren':reviewRows.some(row=>row.problems.length&&exportEntryIds.includes(row.entry.id))?'Mit Hinweisen exportieren':exportReview==='zip'?'ZIP exportieren':'PDF herunterladen'}</button>
  </div>
 </div></div>}
 {lvTarget&&<GuardedDialog value={[lvTarget?.sheetId,sheetName,from,to]} disabled={choosingTarget} onDiscard={()=>{setLvTarget(null);resetSheetFields()}}>{requestClose=><div className="modal small" role="dialog" aria-modal="true" aria-labelledby="lv-target-title">
  <div className="modal-head"><h2 id="lv-target-title">{lvTarget.duplicates?'Position bereits erfasst':'Abrechnungszettel wählen'}</h2></div>
  <p>{position(lvTarget.positionId)?.oz} – {position(lvTarget.positionId)?.text}</p>
  {lvTarget.duplicates?<><p>Diese Position ist auf „{sheets.find(sheet=>sheet.id===lvTarget.sheetId)?.name}“ bereits vorhanden. Möchtest du eine vorhandene Leistung weiterbearbeiten oder eine neue Leistung zur selben Position anlegen?</p>
   <div className="lv-existing-entries">{lvTarget.duplicates.map((entry,index)=><button type="button" key={entry.id} disabled={choosingTarget} onClick={()=>void proceedFromLV(entry)}>
    <Pencil size={16}/><span><strong>Leistung {index+1} weiterbearbeiten</strong><br/>{[dateDE(entry.date),quantityLabel(entry),scopeNames(entry),entry.description].filter(Boolean).join(' · ')}</span>
   </button>)}</div>
   <div className="modal-actions"><button type="button" disabled={choosingTarget} onClick={()=>setLvTarget({...lvTarget,duplicates:undefined})}>Zurück</button><button type="button" className="primary" disabled={choosingTarget} onClick={()=>void proceedFromLV('new')}>Neue Leistung anlegen</button></div>
  </>:<form onSubmit={event=>{event.preventDefault();void proceedFromLV()}}>
   <label>Abrechnungszettel<select autoFocus value={lvTarget.sheetId} disabled={choosingTarget} onChange={event=>setLvTarget({...lvTarget,sheetId:event.target.value})}>
    {sheets.filter(sheet=>sheet.status!=='Abgeschlossen').map(sheet=><option key={sheet.id} value={sheet.id}>{sheet.name} ({dateDE(sheet.from)}–{dateDE(sheet.to)})</option>)}
    <option value="">Neuen Abrechnungszettel erstellen</option>
   </select></label>
   {!lvTarget.sheetId&&<><label>Bezeichnung<input required value={sheetName} onChange={event=>setSheetName(event.target.value)}/></label>
    <label>Von<input type="date" required value={from} onChange={event=>setFrom(event.target.value)}/></label>
    <label>Bis<input type="date" required value={to} onChange={event=>setTo(event.target.value)}/></label></>}
   <div className="modal-actions"><button type="button" disabled={choosingTarget} onClick={requestClose}>Abbrechen</button><button className="primary" disabled={choosingTarget}>{lvTarget.sheetId?'Weiter':'Zettel erstellen'}</button></div>
  </form>}
 </div>}</GuardedDialog>}
 {editing&&<GuardedDialog value={editing} disabled={saving} onDiscard={discardDraft} message="Leistung wirklich verwerfen? Ungespeicherte Eingaben gehen verloren. Bereits gespeicherte Leistungen bleiben erhalten.">{requestClose=><div className="modal accounting-editor" role="dialog" aria-modal="true" aria-label="Leistung zur Abrechnung melden" onClick={e=>e.stopPropagation()}><div className="modal-head"><h2>Leistung zur Abrechnung melden</h2><button className="modal-close-x" title="Schließen" aria-label="Schließen" onClick={requestClose}><X size={20}/></button></div><div className="accounting-editor-grid" ref={node=>{if(node)node.inert=saving}}>
 <label className="wide">Abrechnungszettel<select aria-label="Abrechnungszettel" value={editing.sheetId} disabled={lockedPosition||entries.some(entry=>entry.id===editing.id)} onChange={event=>setEditing({...editing,sheetId:event.target.value})}>
 {sheets.filter(sheet=>sheet.status!=='Abgeschlossen'||sheet.id===editing.sheetId).map(sheet=><option key={sheet.id} value={sheet.id}>{sheet.name} ({dateDE(sheet.from)}–{dateDE(sheet.to)})</option>)}
 </select></label>
 <label className="wide">Eintragsart<select disabled={lockedPosition} value={editing.entryType||'Leistung'} onChange={event=>{
  const entryType=event.target.value as AccountingEntry['entryType'];
  setEditing({...editing,entryType,extraPositionIds:[],quantityText:entryType==='Hinweis'?'':editing.quantityText,estimated:entryType==='Hinweis'?false:editing.estimated});
 }}>
  <option>Leistung</option><option value="Nachreichung">Aufmaß / Nachreichung</option><option value="Hinweis">Hinweis / Bemerkung</option>
 </select></label>
 <div className="wide accounting-picker"><label>LV-Position{!isWork(editing)&&' (optional)'}</label><button type="button" className="lv-select-button" disabled={lockedPosition} onClick={()=>setLvOpen(true)}>{position(editing.positionId)?`${position(editing.positionId)!.oz} – ${position(editing.positionId)!.text}`:'LV-Position auswählen …'}</button>{!isWork(editing)&&editing.positionId&&<button type="button" onClick={()=>setEditing({...editing,positionId:'',quantityText:'',extraPositionIds:[],estimated:false})}>Zuordnung entfernen</button>}
 {editing.entryType==='Nachreichung'&&editing.positionId&&<EvidencePicker title="Weitere Positionen für Sammelaufmaß" items={positions.filter(p=>!isHeading(p)&&!p.archived&&p.id!==editing.positionId).map(p=>({id:p.id,name:p.oz+' – '+p.text}))} selected={editing.extraPositionIds||[]} onChange={ids=>setEditing({...editing,extraPositionIds:ids,quantityText:'',estimated:false})}/>}
 {editingPosition&&<EntryLongText key={editingPosition.id} text={editingPosition.longText}/>}</div><div className="wide accounting-picker"><label>Bauwerke / Bauteile</label><button type="button" className="lv-select-button" onClick={()=>setTreePicker('scope')}>{(editing.buildingIds||[]).length+editing.partIds.length?`${(editing.buildingIds||[]).length} Bauwerke · ${editing.partIds.length} Bauteile`:'Bauwerke / Bauteile auswählen …'}</button><small>{scopeNames(editing)}</small></div><label className="wide">Erläuterung<textarea value={editing.description} onChange={e=>setEditing({...editing,description:e.target.value})}/></label>{counts(editing)&&<><label>Grundlage<select value={editing.basis} onChange={e=>setEditing({...editing,basis:e.target.value as AccountingEntry['basis']})}><option value="plan">Gemäß Plan</option><option value="measured">Menge ermittelt</option><option value="formula">Überschlägige Berechnung</option><option value="document">Gemäß Nachweis</option><option value="open">Noch zu ermitteln</option></select></label><div className="quantity-editor">
  <label>Zuwachsmenge ({editingPosition?.unit||'Einheit laut LV'})
   <input inputMode="decimal" placeholder="z. B. 46,76" value={editing.quantityText} aria-describedby="lv-quantity-hint"
    aria-invalid={Boolean(editing.quantityText?.trim())&&parseQuantity(editing.quantityText)===undefined}
    onChange={e=>setEditing({...editing,quantityText:e.target.value})}/>
  </label>
  <div className="lv-quantity" id="lv-quantity-hint"><span>LV-Menge</span>
   <strong>{editingPosition?editingPosition.contractQty.toLocaleString('de-DE',{maximumFractionDigits:12})+' '+editingPosition.unit:'–'}</strong>
  </div>
  <label className="estimate-check">
   <input type="checkbox" checked={editing.estimated===true} onChange={event=>setEditing({...editing,estimated:event.target.checked})}/>
   Menge geschätzt
  </label>
 </div></>}<div className="wide accounting-picker"><label>Pläne</label><button type="button" className="lv-select-button" onClick={()=>setTreePicker('plans')}>{planIds(editing).length?`${planIds(editing).length} Pläne ausgewählt`:'Pläne auswählen …'}</button><small>{planNames(editing)}</small></div><label className="wide">Hinweise / offene Fragen<textarea value={editing.note} onChange={e=>setEditing({...editing,note:e.target.value})}/></label>{(unrestricted||editing.partIds.length||(editing.buildingIds||[]).length)?<EvidencePicker title="Qualitätsnachweise / Lieferscheine" items={docs.filter(d=>unrestricted||editing.documentIds.includes(d.id)||matchesScope(d,editing.buildingIds||[],editing.partIds)).map(d=>({id:d.id,name:d.name,detail:d.kind+' '+parts.filter(p=>p.id===d.partId||d.partIds?.includes(p.id)).map(p=>p.name).join(', ')}))} selected={editing.documentIds} onChange={ids=>setEditing({...editing,documentIds:ids})}/>:<p className="wide accounting-picker">Keine Bauwerke oder Bauteile ausgewählt. Bitte zuerst eine Zuordnung wählen, um Qualitätsnachweise anzuzeigen.</p>}{(unrestricted||editing.partIds.length||(editing.buildingIds||[]).length)?<EvidencePicker title="Fotos" items={photos.filter(p=>unrestricted||editing.photoIds.includes(p.id)||matchesScope(p,editing.buildingIds||[],editing.partIds)).map(p=>({id:p.id,name:p.name,detail:parts.filter(part=>photoPartIds(p).includes(part.id)).map(part=>part.name).join(', '),photo:p}))} selected={editing.photoIds} onChange={ids=>setEditing({...editing,photoIds:ids})}/>:<p className="wide accounting-picker">Bitte zuerst Bauwerke oder Bauteile auswählen, um zugehörige Fotos anzuzeigen.</p>}{missingAttachments(editing).length>0&&<fieldset className="wide accounting-picker"><legend>Nicht verfügbare Anlagen</legend>
 {missingAttachments(editing).map(({id,label,type})=><div key={type+id} className="missing-attachment">
  <span>{label} nicht verfügbar</span><button type="button" onClick={()=>setEditing(old=>{
   if(!old)return old;
   if(type==='document')return {...old,documentIds:old.documentIds.filter(value=>value!==id)};
   if(type==='photo')return {...old,photoIds:old.photoIds.filter(value=>value!==id)};
   const ids=planIds(old).filter(value=>value!==id);
   return {...old,planIds:ids,planId:ids[0]||''};
  })}>Verknüpfung entfernen</button>
 </div>)}
 </fieldset>}<div className="wide accounting-picker"><label>Foto hinzufügen – Bauteil<select value={photoPart} onChange={e=>setPhotoPart(e.target.value)}><option value="">Bauteil wählen</option>{parts.filter(p=>editing.partIds.includes(p.id)||(editing.buildingIds||[]).includes(p.buildingId||'')).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><input type="file" accept="image/*" multiple disabled={!parts.some(p=>p.id===photoPart&&(editing.partIds.includes(p.id)||(editing.buildingIds||[]).includes(p.buildingId||'')))} onChange={async e=>{const files=Array.from(e.target.files||[]);const part=parts.find(p=>p.id===photoPart);if(!part||!(editing.partIds.includes(part.id)||(editing.buildingIds||[]).includes(part.buildingId||'')))return;try{const added=await accountingPhotos(files.filter(f=>f.type.startsWith('image/')),f=>({id:uid(),projectId,partId:part.id,buildingId:part.buildingId,name:f.name,description:'',categoryId:part.categoryId,captured:today(),created:Date.now(),original:f}));await db.photos.bulkAdd(added);setPhotos(old=>[...old,...added]);setEditing(old=>old?.id===editing.id?{...old,photoIds:[...old.photoIds,...added.map(p=>p.id)]}:old)}catch(err){showError(String(err))}}}/><small>Fotos werden sofort in der Fotodokumentation gespeichert.</small></div><div className="wide accounting-picker"><label className="field-enable-check"><input type="checkbox" checked={fieldEnabled(editing)} onChange={e=>setEditing({...editing,fieldEnabled:e.target.checked})}/> Feldaufmaß erstellen</label>{fieldEnabled(editing)&&<><label>Feldaufmaß – Blatt-Nr.<input readOnly value={editing.fieldSheetNo||nextFieldNo()}/></label><label>LV-Position<input readOnly value={[position(editing.positionId)?.oz,position(editing.positionId)?.text,position(editing.positionId)?.unit].filter(Boolean).join(" · ")}/></label><label>Ausgeführte Leistungen – Maße und Berechnung<textarea rows={6} value={editing.fieldNotes||''} onChange={e=>setEditing({...editing,fieldNotes:e.target.value})}/></label><FieldSketch key={editing.id} expanded={sketchExpanded} onExpandedChange={setSketchExpanded} marks={editing.fieldSketch||[]} onChange={marks=>setEditing(old=>old?.id===editing.id?{...old,fieldSketch:marks}:old)}/><ExportMenu disabled={saving} items={[{label:'Speichern und PDF herunterladen',action:()=>void exportField()}]}/></>}</div></div><div className="modal-actions"><span className="accounting-draft-status" role="status">{
  {empty:'',saving:'Entwurf wird gesichert …',saved:'Entwurf lokal gesichert',error:'Entwurf konnte nicht gesichert werden'}[draft.status]
 }</span>
 <button type="button" disabled={saving} onClick={requestClose}>Verwerfen</button><button disabled={saving} className="primary" onClick={()=>void saveEntry()}><Save size={16}/> Speichern</button></div></div>}</GuardedDialog>}
 </>}
  {editing&&lvOpen&&<LVPicker preferred={parts.filter(p=>editing.partIds.includes(p.id)).flatMap(p=>p.lvIds||[])} positions={positions} selected={editing.positionId} onClose={()=>setLvOpen(false)} onSelect={id=>{setEditing(old=>old?{...old,positionId:id,extraPositionIds:old.extraPositionIds?.filter(key=>key!==id)}:old);setLvOpen(false)}}/>}
 {editing&&treePicker&&<AccountingTreePicker includeParent={treePicker==='scope'} title={treePicker==='scope'?'Bauwerke / Bauteile auswählen':'Pläne auswählen'} nodes={treePicker==='scope'?scopeTree(buildings,parts):planTree(plans)} selected={treePicker==='scope'?[...(editing.buildingIds||[]).map(id=>'building:'+id),...editing.partIds.map(id=>'part:'+id)]:planIds(editing).map(id=>'plan:'+id)} onClose={()=>setTreePicker(null)} onApply={keys=>{if(treePicker==='scope'){updateScope(keys.filter(k=>k.startsWith('building:')).map(k=>k.slice(9)),keys.filter(k=>k.startsWith('part:')).map(k=>k.slice(5)))}else{const ids=keys.map(k=>k.slice(5));setEditing(old=>old?{...old,planIds:ids,planId:ids[0]||''}:old)}setTreePicker(null)}}/>}
 {transfer&&<GuardedDialog value={transfer} className="modalback lv-picker-back" disabled={transferring} onDiscard={()=>setTransfer(null)}>{requestClose=><div className="modal small accounting-transfer" role="dialog" aria-modal="true"><div className="modal-head"><h2>Leistung {transfer.mode==='copy'?'duplizieren':'verschieben'}</h2><button className="modal-close-x" disabled={transferring} onClick={requestClose} aria-label="Schließen"><X size={20}/></button></div><p>{position(transfer.entry.positionId)?.oz} – {position(transfer.entry.positionId)?.text}</p><label>Ziel-Abrechnungszettel<select value={transfer.target} onChange={e=>setTransfer({...transfer,target:e.target.value})}><option value="new">Neuen Abrechnungszettel erstellen</option>{sheets.filter(s=>s.id!==transfer.entry.sheetId&&s.status!=='Abgeschlossen').map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>{transfer.target==='new'&&<><label>Bezeichnung<input value={transfer.name} onChange={e=>setTransfer({...transfer,name:e.target.value})}/></label><label>Von<input type="date" value={transfer.from} onChange={e=>setTransfer({...transfer,from:e.target.value})}/></label><label>Bis<input type="date" value={transfer.to} onChange={e=>setTransfer({...transfer,to:e.target.value})}/></label></>}{transfer.mode==='copy'?<><p>Die Zuwachsmenge bleibt leer. LV-Position, Bauwerke, Bauteile und Pläne werden übernommen.</p><label className="transfer-check"><input type="checkbox" checked={transfer.docs} onChange={e=>setTransfer({...transfer,docs:e.target.checked})}/> Qualitätsnachweise übernehmen</label><label className="transfer-check"><input type="checkbox" checked={transfer.photos} onChange={e=>setTransfer({...transfer,photos:e.target.checked})}/> Fotos übernehmen</label><label className="transfer-check"><input type="checkbox" checked={transfer.field} onChange={e=>setTransfer({...transfer,field:e.target.checked})}/> Feldaufmaß übernehmen</label></>:<p>Mengen, Notizen, Aufmaß und Anlagen werden in den Zielzettel übernommen. Im bisherigen Zettel bleibt ein Vermerk.</p>}<div className="modal-actions"><button disabled={transferring} className="primary" onClick={()=>void applyTransfer()}>{transferring?'Speichern …':transfer.mode==='copy'?'Duplizieren':'Verschieben'}</button></div></div>}</GuardedDialog>}
 
 </section>;
}
