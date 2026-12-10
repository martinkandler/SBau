import {db,uid,type AppCategory,type CategorySystem} from './db';
import {ACCEPTANCE_CATEGORIES,STANDARD_CATEGORIES} from './categoryCatalog';
export async function ensureCategoryCatalog(){
 await db.transaction('rw',db.appCategories,async()=>{
  const existing=await db.appCategories.where('scope').equals('global').count();
  if(!existing){await db.appCategories.bulkPut(STANDARD_CATEGORIES);return}
  const installed=await db.appCategories.bulkGet(ACCEPTANCE_CATEGORIES.map(category=>category.id));
  const missing=ACCEPTANCE_CATEGORIES.filter((_,index)=>!installed[index]);
  if(missing.length)await db.appCategories.bulkAdd(missing);
 });
 // Reconcile previously persisted global defaults without touching project-specific additions.
 const erdbau=await db.appCategories.get('component:2');
 if(erdbau?.scope==='global'&&erdbau.name==='Tiefbau')await db.appCategories.update(erdbau.id,{name:'Erdbau'});
 const hochbau=await db.appCategories.get('component:5');
 if(hochbau?.scope==='global'&&hochbau.name==='Straßenbau')await db.appCategories.update(hochbau.id,{name:'Hochbau'});
 // Legacy category records may still exist in older projects.
 await db.categories.toCollection().modify(c=>{
   if(c.name==='Tiefbau')c.name='Erdbau';
   if(c.name==='Straßenbau')c.name='Hochbau';
 });
}
export async function projectCategoryCatalog(system:CategorySystem,projectId:string){
 await ensureCategoryCatalog();
 const [project,all]=await Promise.all([db.projects.get(projectId),db.appCategories.where('system').equals(system).toArray()]);
 const scoped=all.filter(c=>c.scope==='global'||c.projectId===projectId);
 const categories=new Map(scoped.map(category=>[category.id,category]));
 for(const category of project?.categoryStandards||[]){
  if(category.system===system)categories.set(category.id,category);
 }
 return [...categories.values()].sort((a,b)=>a.sortOrder-b.sortOrder);
}

export async function effectiveCategories(system:CategorySystem,projectId:string){
 const [all,settings]=await Promise.all([projectCategoryCatalog(system,projectId),db.projectCategorySettings.where('projectId').equals(projectId).toArray()]);
 const hidden=new Set(settings.filter(s=>s.hidden).map(s=>s.categoryId));
 return all.filter(c=>c.active&&!hidden.has(c.id));
}

export async function updateCategory(projectId:string,category:AppCategory,patch:Partial<Pick<AppCategory,'name'|'code'|'color'>>){
 await db.transaction('rw',db.projects,db.appCategories,async()=>{
  const project=await db.projects.get(projectId);
  if(category.scope==='global'&&project&&(project.categoryStandards||'code' in patch)){
   const standards=(project.categoryStandards||[]).filter(item=>item.id!==category.id);
   await db.projects.update(projectId,{categoryStandards:[...standards,{...category,...patch}]});
  }else await db.appCategories.update(category.id,patch);
 });
}
export async function addProjectCategory(system:CategorySystem,projectId:string,name:string,parentId?:string,color?:string,code?:string){
 const normalized=name.trim();if(!normalized)throw Error('Bezeichnung erforderlich');
 const all=await effectiveCategories(system,projectId);
 if(all.some(c=>c.parentId===parentId&&c.name.toLocaleLowerCase('de')===normalized.toLocaleLowerCase('de')))throw Error('Kategorie existiert bereits');
 const item:AppCategory={id:uid(),system,scope:'project',projectId,name:normalized,parentId,color,code:code?.trim()||undefined,sortOrder:Date.now(),active:true};
 await db.appCategories.add(item);if(system==='component')await db.categories.add({id:item.id,projectId,name:normalized,color:color||'#89939e',order:Date.now()});return item;
}
export async function setProjectCategoryHidden(projectId:string,categoryId:string,hidden:boolean){
 await db.projectCategorySettings.put({id:projectId+':'+categoryId,projectId,categoryId,hidden});
}
