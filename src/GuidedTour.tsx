import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {ArrowLeft,ArrowRight,BookOpen,CheckCircle2,Download,Minimize2,X} from 'lucide-react';
import {TOUR_CHAPTERS,TOUR_STEPS} from './tourSteps';
import {loadDemoAsset,demoPracticeFiles} from './demoAssets';
import {downloadBlob} from './pdfExport';
import {showError} from './dialogs';

const STORAGE='sbau-demo-tour-step';
export const resetTourProgress=()=>localStorage.removeItem(STORAGE);
type Step=typeof TOUR_STEPS[number];

function useTourPosition(step:Step,visible:boolean,panel:React.RefObject<HTMLElement|null>){
 const [position,setPosition]=useState<{left:number;top:number}>();
 useLayoutEffect(()=>{
  if(!visible)return;
  let frame=0,highlighted:Element|undefined;
  const update=()=>{
   const element=panel.current;
   if(!element)return;
   const candidate=step.selector?document.querySelector(step.selector):null;
   const rect=candidate?.getBoundingClientRect();
   const target=rect&&rect.width&&rect.height&&rect.right>0&&rect.bottom>0&&rect.top<innerHeight&&rect.left<innerWidth?candidate||undefined:undefined;
   if(highlighted!==target){
    highlighted?.removeAttribute('data-tour-focus');
    highlighted=target;
    highlighted?.setAttribute('data-tour-focus','true');
   }
   const margin=12,{offsetWidth:width,offsetHeight:height}=element;
   const right=Math.max(margin,innerWidth-width-margin),bottom=Math.max(margin,innerHeight-height-margin);
   const spots=[{left:right,top:bottom},{left:margin,top:bottom},{left:right,top:margin},{left:margin,top:margin}];
   const overlap=(spot:typeof spots[number])=>!rect||!target?0:
    Math.max(0,Math.min(spot.left+width,rect.right)-Math.max(spot.left,rect.left))*
    Math.max(0,Math.min(spot.top+height,rect.bottom)-Math.max(spot.top,rect.top));
   const next=spots.reduce((best,candidate)=>overlap(candidate)<overlap(best)?candidate:best);
   setPosition(old=>old?.left===next.left&&old.top===next.top?old:next);
  };
  const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(update)};
  update();
  const observer=new MutationObserver(schedule);
  observer.observe(document.body,{childList:true,subtree:true});
  const size=new ResizeObserver(schedule);
  if(panel.current)size.observe(panel.current);
  window.addEventListener('resize',schedule);window.addEventListener('scroll',schedule,true);
  return()=>{
   cancelAnimationFrame(frame);observer.disconnect();size.disconnect();
   window.removeEventListener('resize',schedule);window.removeEventListener('scroll',schedule,true);
   highlighted?.removeAttribute('data-tour-focus');
  };
 },[step,visible,panel]);
 return position;
}

export default function GuidedTour({area,onArea,onExit}:{area:string;onArea:(area:string)=>void;onExit:()=>void}){
 const [index,setIndex]=useState(()=>Math.max(0,TOUR_STEPS.findIndex(step=>step.id===localStorage.getItem(STORAGE))));
 const [minimized,setMinimized]=useState(false);
 const [downloading,setDownloading]=useState(false);
 const panel=useRef<HTMLElement>(null);
 const step=TOUR_STEPS[index];
 const originalArea=useRef(onArea);
 originalArea.current=onArea;
 useEffect(()=>{
  originalArea.current(step.area);
  localStorage.setItem(STORAGE,step.id);
 },[step]);
 const position=useTourPosition(step,!minimized,panel);
 const go=(id:string)=>{const next=TOUR_STEPS.findIndex(item=>item.id===id);if(next>=0)setIndex(next)};
 const download=async()=>{
  if(!step.sample||downloading)return;
  const file=demoPracticeFiles[step.sample];
  setDownloading(true);
  try{downloadBlob(await loadDemoAsset(file),file)}
  catch(error){showError('Übungsdatei konnte nicht geladen werden: '+String(error))}
  finally{setDownloading(false)}
 };
 if(minimized)return createPortal(<button className="tour-resume" type="button" onClick={()=>setMinimized(false)}><BookOpen size={17}/> Tour einblenden</button>,document.body);
 return createPortal(<div className="tour-root">
  <section ref={panel} className="tour-popover" role="dialog" aria-modal="false" aria-label="Tour zum Musterprojekt" style={position}>
   <div className="tour-top"><span><BookOpen size={17}/> Schritt {index+1} von {TOUR_STEPS.length}</span>
    <button type="button" title="Tour einklappen" aria-label="Tour einklappen" onClick={()=>setMinimized(true)}><Minimize2 size={17}/></button>
    <button type="button" title="Tour beenden" aria-label="Tour beenden" onClick={onExit}><X size={17}/></button>
   </div>
   <div className="tour-selectors">
    <div className="tour-chapter"><label htmlFor="demo-tour-chapter">Kapitel</label><select id="demo-tour-chapter" value={step.chapter} onChange={event=>go(TOUR_CHAPTERS.find(chapter=>chapter.title===event.target.value)!.steps[0].id)}>
     {TOUR_CHAPTERS.map(chapter=><option key={chapter.title}>{chapter.title}</option>)}
    </select></div>
    <div className="tour-chapter"><label htmlFor="demo-tour-topic">Thema</label><select id="demo-tour-topic" value={step.id} onChange={event=>go(event.target.value)}>
     {TOUR_STEPS.filter(item=>item.chapter===step.chapter).map(item=><option value={item.id} key={item.id}>{item.title}</option>)}
    </select></div>
   </div>
   <div className="tour-progress" aria-hidden="true"><span style={{width:`${(index+1)/TOUR_STEPS.length*100}%`}}/></div>
   <div className="tour-content" key={step.id}>
    <h3 aria-live="polite">{step.title}</h3>
    <p>{step.description}</p>
    {step.exercise&&<p className="tour-task"><strong>Ausprobieren</strong>{step.exercise}</p>}
    {step.sample&&<button type="button" disabled={downloading} onClick={()=>void download()}><Download size={15}/> Übungsdatei herunterladen</button>}
    {area!==step.area&&<button type="button" onClick={()=>onArea(step.area)}>Zur Übung wechseln</button>}
   </div>
   <div className="tour-controls">
    <button type="button" disabled={index===0} onClick={()=>setIndex(index-1)}><ArrowLeft size={16}/> Zurück</button>
    {index===TOUR_STEPS.length-1?<button type="button" className="primary" onClick={()=>{resetTourProgress();onExit()}}><CheckCircle2 size={16}/> Abschließen</button>:
     <button type="button" className="primary" onClick={()=>setIndex(index+1)}>Weiter <ArrowRight size={16}/></button>}
   </div>
  </section>
 </div>,document.body);
}
