import {useState,useRef,useLayoutEffect} from 'react'
import {usePlanner} from '@/lib/store'
import {dayKey,addDays} from '@/lib/dates'
import {Modal,Field,inputClass} from './modal'
import {Link} from '@tanstack/react-router'

export const common='Я вижу призвание человечества в том, чтобы постигать мир и передавать способность познавать дальше. Каждый ребёнок получает от нас язык, вопросы и способы поиска. Однажды он увидит то, чего мы ещё не умеем видеть.'
const questions=[
 'Что даст мне силы для встречи с близкими или сосредоточенной работы?',
 'Какой шаг даст мне больше свободы выбирать, чему посвятить время?',
 'Какое время я защищу от случайных дел и кому его посвящу?',
 'Что я выберу делать, когда освобожу это время?',
 'Что я хочу понять настолько хорошо, чтобы объяснить своими словами?',
 'Какой инструмент поможет проверить мою догадку на практике?',
 'Какую трудность ученика я уже наблюдал и как проверю, что моя разработка ему помогла?',
 'Какой вопрос ребёнка я готов исследовать вместе с ним, оставив открытие за ним?',
 'Что человек сможет сделать без меня после нашей встречи?',
 'Какое знание или умение останется у другого человека и что он сможет передать дальше?'
]
const edges=[[0,3],[1,3],[2,3],[3,4],[4,5],[5,6],[6,8],[4,7],[7,9],[8,9]]
const positions=['1/1/2/3','1/3/2/5','1/5/2/7','2/2/3/6','3/2/4/6','4/1/5/4','5/1/6/4','4/4/7/7','6/1/7/4','7/2/8/6']
export function Constellation({names,uid}:{names:string[],uid:string}){
 const s=usePlanner(),[chosen,choose]=useState(4),[open,show]=useState(false),[task,title]=useState(''),[due,date]=useState(dayKey()),[goal,select]=useState('')
 const wrap=useRef<HTMLDivElement>(null),[paths,set]=useState<string[]>([])
 useLayoutEffect(()=>{
  const el=wrap.current!
  const nodes=Array.from(el.querySelectorAll('button'))
  const measure=()=>{
   const box=el.getBoundingClientRect()
   const bounds=nodes.map(n=>n.getBoundingClientRect())
   set(edges.map(([i,j])=>{
    const a=bounds[i],b=bounds[j],x=a.left+a.width/2-box.left,y=a.bottom-box.top,u=b.left+b.width/2-box.left,v=b.top-box.top,h=(y+v)/2
    return 'M'+x+' '+y+' C'+x+' '+h+' '+u+' '+h+' '+u+' '+v
   }))
  }
  const observer=new ResizeObserver(measure);observer.observe(el);nodes.forEach(n=>observer.observe(n));measure()
  return ()=>observer.disconnect()
 },[names])
 const reach=new Set([chosen]),roots=new Set([chosen])
 for(const [a,b] of edges)if(reach.has(a))reach.add(b)
 for(const [a,b] of [...edges].reverse())if(roots.has(b))roots.add(a)
 const prefix='purpose:'+uid+':'+chosen+':'
 const tasks=s.tasks.filter(t=>t.externalId?.startsWith(prefix))
 return <div className="constellation">
 <div className="star-field" ref={wrap}>
 <svg aria-hidden="true" width="100%" height="100%">{paths.map((d,i)=><path key={i} d={d} fill="none" strokeWidth="1.7" stroke={reach.has(edges[i][0])||roots.has(edges[i][1])?'#e9bf7a':'#426071'}/>)}</svg>
 {names.map((n,i)=><button type="button" key={i} style={{gridArea:positions[i]}} onClick={()=>choose(i)} aria-pressed={i===chosen} data-path={reach.has(i)||roots.has(i)}><i aria-hidden="true"/>{n}</button>)}
 </div>
 <div className="star-detail"><span className="rubric">От смысла к действию</span><h3>{names[chosen]}</h3><p>{questions[chosen]}</p>
 {tasks.map(t=><label key={t.id}><input type="checkbox" checked={t.status==='Выполнено'} onChange={()=>s.completeTask(t.id)}/>{t.title} · {t.deadline}</label>)}
 <button className="folio-btn" onClick={()=>{title('');date(dayKey());select('');show(true)}}>+ Запланировать действие</button> <Link to="/tasks">К задачам →</Link></div>
 {open&&<Modal title={names[chosen]} onClose={()=>show(false)}><p className="mb-4">{questions[chosen]}</p>
 <Field label="Что я сделаю"><textarea autoFocus className={inputClass} value={task} onChange={e=>title(e.target.value)}/></Field>
 <Field label="Срок"><input type="date" className={inputClass} value={due} onChange={e=>date(e.target.value)}/></Field>
 <Field label="Связать с целью"><select className={inputClass} value={goal} onChange={e=>select(e.target.value)}><option value="">Без связи</option>{s.goals.map(g=><option key={g.id} value={g.id}>{g.title}</option>)}</select></Field>
 <button className="folio-btn" disabled={!task.trim()||!due} onClick={()=>{s.addTask({title:task.trim(),project:'Входящие',goalId:goal,deadline:due,priority:'Средний',description:names[chosen]+'\n'+questions[chosen],externalId:prefix+crypto.randomUUID()});show(false)}}>Добавить в Порядок</button></Modal>}
 </div>
}

export function Journal(){
 const s=usePlanner(),[shift,change]=useState(0)
 const week=addDays(dayKey(),shift*7-(new Date().getDay()+6)%7)
 const fmt=(d:string)=>d.split('-').reverse().join('.')
 let all:Record<string,string[]>={}
 try{const obj=JSON.parse(s.reflections||'{}');if(obj&&typeof obj==='object'&&!Array.isArray(obj))all=obj}catch{}
 const notes=Array.isArray(all[week])?all[week]:[]
 return <div className="weekly"><span className="rubric">Летопись</span><h3>Что изменилось за неделю</h3>
 <div><button onClick={()=>change(shift-1)} aria-label="Предыдущая неделя">←</button> {fmt(week)} — {fmt(addDays(week,6))} <button aria-label="Следующая неделя" disabled={!shift} onClick={()=>change(shift+1)}>→</button></div>
 {['Что я теперь умею сделать самостоятельно?','Кому я помог понять что-то новое? Как я это заметил?','Какой вопрос хочу проверить на следующей неделе?'].map((q,i)=><label key={i}>{q}<textarea rows={2} className="folio-input" value={typeof notes[i]==='string'?notes[i]:''} onChange={e=>{const copy=[...notes];copy[i]=e.target.value;usePlanner.setState({reflections:JSON.stringify({...all,[week]:copy})})}}/></label>)}
 <small>Записи сохраняются автоматически в базе «Порядка».</small></div>
}
