import {BookView} from "./book";
import {useState} from "react";
import {usePlanner,type Goal,type Task} from "@/lib/store";
import {dayKey,addDays} from "@/lib/dates";
import {Modal,Field,inputClass} from "@/components/modal";
import {BackupStatus} from "@/lib/local-copy";
import {goalsForSession,tasksForSession} from "@/lib/recovery";
import {Link} from "@tanstack/react-router";

export const periods=["5 лет","Год","Месяц","Неделя","День"];
const sample=[
 "Создать самостоятельный образовательный продукт для разных дисциплин",
 "Проверить метод обучения на двух дисциплинах и с другим учеником",
 "Убедиться, что после занятия я могу решить новую задачу без подсказки",
 "Пройти миссию и повторить её через два дня на других данных",
 "Самостоятельно разобрать журнал ошибок и записать затруднение"
];
const fmt=(s:string)=>s?s.split("-").reverse().join("."):"";
function suggested(n:number){
 const d=new Date(); if(n===0||n===1)d.setFullYear(d.getFullYear()+(n===0?5:1));
 if(n===2)d.setDate(d.getDate()+30);
 return n===3?addDays(dayKey(),6):dayKey(d);
}
function path(g:Goal,goals:Goal[]){
 const a=[g];while(a.length<5){const p=goals.find(x=>x.id===a[0].parentId);if(!p||a.includes(p))break;a.unshift(p)}
 return a.map(x=>x.title).join(" → ");
}
function named(g:Goal){return (g.horizon==null?"Цель":periods[g.horizon])+" · "+g.title}
function available(gs:Goal[]){return goalsForSession(gs,{signedIn:false})}
export function GoalChoice({value,change}:{value:string;change:(v:string)=>void}){
 const goals=available(usePlanner(s=>s.goals));
 return <Field label="Связь с целью"><select className={inputClass} value={value} onChange={e=>change(e.target.value)}>
 <option value="">Без связи</option>{goals.map(g=><option key={g.id} value={g.id}>{named(g)} {g.deadline?fmt(g.deadline):""}</option>)}</select>
 {value&&<small className="mt-2 block text-mist">{goals.filter(g=>g.id===value).map(g=>path(g,goals))}</small>}</Field>
}
export function GoalTag({task}:{task:Task}){
 const goals=usePlanner(s=>s.goals),g=goals.find(x=>x.id===task.goalId);
 return g?<small title={path(g,goals)} className="block text-xs font-normal text-gold">{named(g)}</small>:null;
}
export function Daily({home=false}:{home?:boolean}){
 const tasks=tasksForSession(usePlanner(s=>s.tasks),{signedIn:false});
 const goals=available(usePlanner(s=>s.goals)),today=dayKey();
 const list=tasks.filter(t=>goals.some(g=>g.id===t.goalId));
 const done=list.filter(t=>t.status==="Выполнено"&&t.completed&&Number.isFinite(Date.parse(t.completed))&&dayKey(new Date(t.completed))===today);
 const due=list.filter(t=>t.status!=="Выполнено"&&t.deadline===today);
 return <Link to={home?"/":"/zamysel"} className="block rounded-card border border-line bg-panel px-4 py-3 text-sm"><strong className="text-gold">{home?"Сегодня → ":"Замысел → "}</strong> Выполнено задач по целям за день — {done.length}. Осталось на сегодня — {due.length}.
 {done.length>0&&<span className="mt-1 block text-mist">{[...new Set(done.map(t=>goals.find(g=>g.id===t.goalId)?.title))].join(" • ")}</span>}</Link>
}
const btn="rounded-full bg-gold px-4 py-2 text-sm font-bold text-ink";
const secondary="rounded-full border border-line bg-panel-2 px-3 py-2 text-sm text-cream";
type Draft={level:number;parent:string;id:string;title:string;deadline:string;source:string};
export function Strategy(){
 const s=usePlanner(),gs=available(s.goals),tasks=tasksForSession(s.tasks,{signedIn:false});
 const [edit,set]=useState<Draft|null>(null),[selected,select]=useState(""),[message,msg]=useState("");
 const [step,stepSet]=useState(""),[action,actionSet]=useState("");
 const roots=gs.filter(g=>g.horizon===0);
 const active=roots.find(g=>g.id===selected)??roots[0];
 const loose=gs.filter(g=>g.horizon==null);
 function start(level:number,parent="",g?:Goal){set({level,parent,id:g?.id||"",title:g?.title||"",deadline:g?.deadline??suggested(level),source:""});msg("")}
 function save(d:Draft){
  if(!d.title.trim()||!d.deadline||(d.level>0&&!gs.some(g=>g.id===d.parent&&g.horizon===d.level-1)))return;
  const fields={title:d.title.trim(),deadline:d.deadline,horizon:d.level,parentId:d.parent};
  let id=d.id||d.source;
  if(id)s.updateGoal(id,fields);else {s.addGoal({...fields,content:""});id=usePlanner.getState().goals.at(-1)!.id}
  if(!d.level)select(id);set(null);
 }
 function seed(){
  if(usePlanner.getState().goals.some(g=>g.horizon!=null))return;
  let parentId="";
  sample.forEach((title,horizon)=>{s.addGoal({title,horizon,parentId,content:"",deadline:suggested(horizon)});parentId=usePlanner.getState().goals.at(-1)!.id});
 }
 type Branch={g:Goal;rows:Task[];children:Branch[]};
 function branch(g:Goal):Branch{
  const children=gs.filter(x=>x.parentId===g.id&&x.horizon===g.horizon!+1&&x.horizon<5).map(branch);
  return {g,children,rows:[...tasks.filter(t=>t.goalId===g.id),...children.flatMap(c=>c.rows)]}
 }
 function tree({g,children,rows}:ReturnType<typeof branch>):React.ReactNode{
  const n=g.horizon!,count=rows.filter(t=>t.status==="Выполнено").length;
  const pct=rows.length?Math.round(100*count/rows.length):0;
  return <div key={g.id} className="relative space-y-3">
   <article className={"z-goal z-h"+n+" rounded-card border border-line bg-panel p-4"}>
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-mist"><b className="font-bold uppercase tracking-widest text-gold">{periods[n]}</b><span>{g.done?"Достигнута":g.deadline?"До "+fmt(g.deadline):"Без срока"}</span></div>
    <h3 className="mt-2 text-lg font-semibold break-words">{g.title}</h3>
    {g.content&&<p className="mt-1 text-sm text-mist">{g.content}</p>}
    {rows.length>0&&<><div className="mt-3 flex justify-between text-xs text-mist"><span>Выполнено · {count} из {rows.length}</span><b>{pct}%</b></div>
    <div className="my-2 h-1 overflow-hidden rounded bg-line"><div style={{width:pct+"%"}} className="h-full bg-gold"/></div></>}
    {rows.filter(t=>t.goalId===g.id).map(t=><div key={t.id} className="flex items-center gap-3 border-b border-line py-2 text-sm">
     <input type="checkbox" aria-label={t.title} className="size-5 accent-yellow-500" checked={t.status==="Выполнено"} onChange={()=>s.completeTask(t.id)}/>
     <span className="flex-1 break-words">{t.title}</span><button className="text-mist" onClick={()=>s.updateTask(t.id,{goalId:""})}>Отвязать</button></div>)}
    <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
     {n<4&&<button className={secondary} onClick={()=>start(n+1,g.id)}>+ {periods[n+1]}</button>}
     <button className="text-gold" onClick={()=>start(n,g.parentId,g)}>Править</button>
     <button onClick={()=>s.toggleGoal(g.id)}>{g.done?"Вернуть в работу":"Цель достигнута"}</button>
     <button className="text-gold" onClick={()=>{actionSet("");stepSet(g.id)}}>+ Задача на сегодня</button>
     <select aria-label={"Связать задачу с целью "+g.title} className="max-w-full rounded-xl bg-panel-2 p-2 text-sm" value="" onChange={e=>{if(e.target.value)s.updateTask(e.target.value,{goalId:g.id})}}>
      <option value="">+ Связать задачу</option>{tasks.filter(t=>!t.goalId).map(t=><option key={t.id} value={t.id}>{t.title}</option>)}</select>
    </div>
   </article>
   {children.length>0&&<div className="z-level space-y-3">{children.map(tree)}</div>}
  </div>
 }
 const linked=tasks.filter(t=>gs.some(g=>g.id===t.goalId));
 const closed=linked.filter(t=>t.status==="Выполнено").length;
 const ratio=linked.length?Math.round(100*closed/linked.length):0;
 const now=linked.filter(t=>t.deadline===dayKey()||(t.completed&&Number.isFinite(Date.parse(t.completed))&&dayKey(new Date(t.completed))===dayKey())).sort((a,b)=>Number(a.status==="Выполнено")-Number(b.status==="Выполнено"));
 return <div className="z-book space-y-5 pb-8">
 <header className="z-sky">
 <div className="z-small">Личная миссия</div>
 <h1>Замысел</h1>
 <p className="z-verse">{s.mission||"Чему я научился сам и чему смогу научить другого?"}</p>
 <PlanEditor/>
 </header>
 <BookView/>
 <div className="z-panels">
 <section><h2>Движение к целям</h2>
 <div className="z-stats">
 <div className="z-ring" style={{background:"conic-gradient(var(--ring,#386e62) 0 "+ratio+"%, var(--track,#e6dfcf) "+ratio+"% 100%)"}}><div>{ratio}%</div></div>
 <div className="z-legend"><div>Выполнено <b>{closed}</b></div><div>В работе и ожидании <b>{linked.length-closed}</b></div>
 <Link to="/tasks">Все задачи →</Link></div>
 </div></section>
 <section><div className="z-row"><h2>Сегодня</h2><Link to="/">В Порядок →</Link></div>
 {now.length===0?<p className="z-empty">Выбери цель ниже и добавь задачу на сегодня. Здесь появится твой первый шаг.</p>:now.map(t=><label key={t.id} className="z-action"><input type="checkbox" checked={t.status==="Выполнено"} onChange={()=>s.completeTask(t.id)}/><span><span>{t.title}</span><small>{gs.find(g=>g.id===t.goalId)?.title}</small></span></label>)}
 </section></div>
 <details className="border-y border-line py-3"><summary className="font-display text-xl text-gold">Мой путь и распределение времени</summary>
 <PlanText/></details>
 <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-3xl">От пяти лет до дня</h2><button className={btn} onClick={()=>start(0)}>+ Цель на 5 лет</button></div>
 {step&&<Modal title="Задача на сегодня" onClose={()=>stepSet("")}><p className="text-mist">{gs.find(g=>g.id===step)?.title}</p>
 <form onSubmit={e=>{e.preventDefault();if(!action.trim()||!gs.some(g=>g.id===step))return;s.addTask({title:action.trim(),goalId:step,project:"Входящие",priority:"Средний",deadline:dayKey(),description:""});stepSet("")}}>
 <input autoFocus className={inputClass} placeholder="Что я сделаю сегодня?" value={action} onChange={e=>actionSet(e.target.value)}/>
 <button className={btn+" mt-3"} disabled={!action.trim()}>Добавить в Порядок</button></form></Modal>}
  <p className="text-sm text-mist">Процент учитывает задачи всех подцелей. Когда достигнешь самой цели, отметь это отдельно.</p>
 {!active?<article className="space-y-3 rounded-card border border-line p-4"><h3 className="text-gold">Пример для первого запуска</h3>
 {sample.map((t,i)=><p key={t} className="text-sm"><b>{periods[i]} · </b>{t}</p>)}
 <button className={btn} onClick={seed}>Добавить пять целей из примера</button></article>:<>
 {roots.length>1&&<select className={inputClass} value={active.id} onChange={e=>select(e.target.value)}>{roots.map(r=><option key={r.id} value={r.id}>{r.title}</option>)}</select>}
 {tree(branch(active))}</>}
 {loose.length>0&&<p className="text-sm text-mist">Целей вне иерархии — {loose.length}. При добавлении уровня можно выбрать существующую цель.</p>}
 <details><summary>Резервные копии</summary><BackupStatus/></details>
 {edit&&<Modal title={periods[edit.level]} onClose={()=>set(null)}>
 {!edit.id&&loose.length>0&&<Field label="Использовать цель"><select className={inputClass} value={edit.source} onChange={e=>{const g=loose.find(g=>g.id===e.target.value);set({...edit,source:g?.id||"",title:g?.title||"",deadline:g?.deadline||suggested(edit.level)})}}><option value="">Новая цель</option>{loose.map(g=><option key={g.id} value={g.id}>{g.title}</option>)}</select></Field>}
 {edit.level>0&&<Field label="Родительская цель"><select className={inputClass} value={edit.parent} onChange={e=>set({...edit,parent:e.target.value})}>{gs.filter(g=>g.horizon===edit.level-1).map(g=><option key={g.id} value={g.id}>{g.title}</option>)}</select></Field>}
 <Field label="Ожидаемый результат"><textarea className={inputClass} value={edit.title} onChange={e=>set({...edit,title:e.target.value})}/></Field>
 <Field label="Срок"><input type="date" className={inputClass} value={edit.deadline} onChange={e=>set({...edit,deadline:e.target.value})}/></Field>
 {message&&<p role="alert">{message}</p>}
 <button className={btn} disabled={!edit.deadline||!edit.title.trim()} onClick={()=>save(edit)}>Сохранить</button>
 {edit.id&&<button className="ml-3 text-sm text-ember" onClick={()=>{if(gs.some(g=>g.parentId===edit.id)){msg("Сначала перенеси или отсоедини дочерние цели.");return} s.updateGoal(edit.id,{horizon:undefined,parentId:""});set(null)}}>Вынести из иерархии</button>}
 </Modal>}
 </div>
}

function usePlan(){
 const s=usePlanner();
 const plan=s.strategyText??"Опишите свои приоритеты, цели и распределение времени.";

 return {mission:s.mission,plan};
}
function PlanText(){const {plan}=usePlan();return <p className="my-4 whitespace-pre-wrap leading-7">{plan}</p>}
export function linkedGoalTasks(goal:Goal,goals:Goal[],tasks:Task[]){
 const ids=new Set([goal.id]);
 for(let i=0;i<4;i++)for(const g of goals)if(g.parentId&&ids.has(g.parentId))ids.add(g.id);
 return tasksForSession(tasks,{signedIn:false}).filter(t=>t.goalId&&ids.has(t.goalId));
}
export function PlanProgress({rows}:{rows:Task[]}){
 if(!rows.length)return null;
 const n=rows.filter(t=>t.status==="Выполнено").length;
 return <p className="mt-2 text-sm text-gold">Задачи Замысла · {n} из {rows.length} · {Math.round(100*n/rows.length)}%</p>
}
export function PlanEditor({expanded=false}:{expanded?:boolean}){
 const current=usePlan();
 const [draft,setDraft]=useState<null|{mission:string;plan:string;base:typeof current}>(null);
 const [saved,mark]=useState(false);
 const changed=draft&&(current.mission!==draft.base.mission||current.plan!==draft.base.plan);
 function open(){mark(false);setDraft({...current,base:current})}
 function close(){if(!draft||(draft.mission===draft.base.mission&&draft.plan===draft.base.plan)||confirm("Закрыть без сохранения изменений?"))setDraft(null)}
 function save(){
 if(!draft||changed)return;
 usePlanner.setState({mission:draft.mission.trim(),strategyText:draft.plan.trim()});
 setDraft(null);mark(true)
 }
 return <div className={expanded?"orbit-plan rounded-card border border-line bg-panel p-5":"orbit-tools"}>
 {expanded&&<><h2 className="font-display text-2xl text-gold">Замысел</h2><p className="my-3 whitespace-pre-wrap">{current.mission}</p>
 <details className="mb-4"><summary className="cursor-pointer text-gold">Стратегия и распределение времени</summary><PlanText/></details></>}
 <div className="flex flex-wrap items-center gap-4"><button className="orbit-edit" type="button" onClick={open}>Редактировать Замысел</button>
 {expanded?<Link className="text-sm text-gold" to="/zamysel">К стратегии →</Link>:<Link className="text-sm text-gold" to="/goals">Цели в Порядке →</Link>}</div>
 {saved&&<p role="status" className="mt-2 text-sm text-gold">Сохранено в Замысле и Порядке</p>}
 {draft&&<Modal title="Редактировать Замысел" onClose={close}>
 <div className="orbit-form">
 <Field label="Личная миссия"><textarea autoFocus className={inputClass} rows={4} value={draft.mission} onChange={e=>setDraft({...draft,mission:e.target.value})}/></Field>
 <Field label="Стратегия и распределение времени"><textarea className={inputClass} rows={9} value={draft.plan} onChange={e=>setDraft({...draft,plan:e.target.value})}/></Field>
 {changed&&<p role="alert" className="my-2">В другой вкладке появились правки. Скопируй свой текст перед обновлением. <button className="underline" onClick={open}>Загрузить новые данные</button></p>}
 <button type="button" className={btn} disabled={!!changed||!draft.mission.trim()||!draft.plan.trim()} onClick={save}>Сохранить изменения</button>
 <button type="button" className="ml-3 text-sm" onClick={close}>Отмена</button>
 </div></Modal>}
 </div>
}
