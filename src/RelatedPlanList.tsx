import {FileText} from 'lucide-react';
import {planLevels,planNameOrder,type RelatedPlan} from './planLinks';

export default function RelatedPlanList({entries,onOpen,currentPlanId}:{
 entries:RelatedPlan[];onOpen:(id:string)=>void;currentPlanId?:string;
}){
 const direct=entries.filter(entry=>!entry.inherited),inherited=entries.filter(entry=>entry.inherited);
 const groups=(rows:RelatedPlan[])=>planLevels.map(([level,title])=>{
  const items=rows.filter(({plan})=>(plan.level||'overview')===level).sort((a,b)=>planNameOrder(a.plan,b.plan));
  if(!items.length)return null;
  return <section className="related-plan-group" key={level}>
   <h4>{title}</h4>
   <div className="related-plan-items">{items.map(({plan,reasons})=>
    <button key={plan.id} type="button" className="plan-list-item related-plan-item"
     aria-current={currentPlanId===plan.id?'true':undefined} onClick={()=>onOpen(plan.id)}>
     <FileText size={16} aria-hidden="true"/>
     <span><strong>{plan.name}</strong><small>{reasons.join(' · ')}</small></span>
     <small>{[plan.number,plan.revision&&'Index '+plan.revision].filter(Boolean).join(' · ')}</small>
    </button>
   )}</div>
  </section>;
 });
 return <div className="related-plan-list">
  {direct.length?groups(direct):<p>Keine direkt zugeordneten oder markierten Pläne.</p>}
  {!!inherited.length&&<details className="related-plan-inherited">
   <summary>Weitere Pläne des Bauwerks ({inherited.length})</summary>
   {groups(inherited)}
  </details>}
 </div>;
}
