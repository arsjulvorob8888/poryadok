import {Constellation,Journal,common} from "./purpose"
import {useEffect,useRef,useState,useMemo} from 'react'
import {usePlanner} from '@/lib/store'
import {parse,valid,chapters,ranges,tables,type Book} from '@/lib/book'
import {dayKey} from '@/lib/dates'
import {Modal,inputClass} from './modal'
const subtitles=[3,7,10,17,24,31,34,47,49,62,64,76,78]
const titleIds=[0,15,21,29,39,45,57,69]
export function BookView(){
 const s=usePlanner(),raw=s.strategyBook
 const book=useMemo(()=>{try{const b=JSON.parse(raw||'');return valid(b)?b:null}catch{return null}},[raw])
 const [question,ask]=useState<{text:string,yes:()=>void}|null>(null)
 const prompt=question&&<Modal title="Подтвердить изменения" onClose={()=>ask(null)}><p>{question.text}</p><div className="mt-5 flex gap-4"><button className="folio-btn" onClick={()=>{ask(null);question.yes()}}>Подтвердить</button><button onClick={()=>ask(null)}>Отмена</button></div></Modal>
 const top=useRef<HTMLDivElement>(null),file=useRef<HTMLInputElement>(null)
 const [page,go]=useState(0),[draft,edit]=useState<Book|null>(null),[note,msg]=useState('')
 const [row,pick]=useState(0),[date,when]=useState(dayKey()),[goal,target]=useState('')
 const current=draft||book,c=current?.cells
 function jump(i:number){go(i);msg('');top.current?.scrollIntoView({block:'start'})}
 function persist(b:Book){
  usePlanner.setState({strategyBook:JSON.stringify(b)})
 }
 async function upload(f:File){
  let next:Book
  try{next=await parse(f)}catch{msg('Выбери исходный документ «ЗАМЫСЕЛ.docx» с восемью разделами и семью таблицами. Данные не изменены.');return}
  async function apply(){
   if(book){next.uid=book.uid;next.cells[16]=book.cells[16]}
   if(raw){
    const status=await window.orbit.action('backup')
    if(!status.startsWith('Копия сохранена')){msg(status);return}
   }
   persist(next);jump(0);msg('Загружены 8 разделов и 7 таблиц')
  }
  if(raw)ask({text:'Заменить восемь разделов текстом Word? Созданные задачи и прежняя миссия сохранятся.',yes:apply})
  else await apply()
 }
 const personal=window.orbit.personal
 function loadPersonal(){
  if(!personal)return
  void upload(new File([Uint8Array.from(atob(personal),v=>v.charCodeAt(0))],'Замысел.docx'))
 }
 useEffect(()=>{if(!raw&&personal)loadPersonal()},[])
 const cover=<header className="z-sky sky-title">
 <div className="z-small">Разум　·　Познание　·　Созидание</div>
 <h1>Замысел</h1>
 <p className="z-verse">{book?.cells[82][0][0]||s.mission}</p>
 <div className="sky-links">
 {book&&<><button disabled={!!draft} onClick={()=>jump(1)}>Карта целей →</button><button disabled={!!draft} onClick={()=>jump(7)}>Итоги недели →</button></>}
 <button onClick={()=>document.getElementById('purpose-work')?.scrollIntoView()}>Мои дела ↓</button></div></header>
 const input=<input type="file" hidden ref={file} accept=".docx" onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void upload(f)}}/>
 const importBtn=<button className="folio-btn" onClick={()=>file.current?.click()}>{book?'Заменить из Word':'Выбрать документ Word'}</button>
 if(!c||!current)return <>{cover}<div className="folio-intro">{input}{prompt}<div><strong>Моя стратегия</strong><p>Открой «ЗАМЫСЕЛ.docx» один раз. Все восемь разделов сохранятся на этом компьютере.</p>{note&&<p role="alert">{note}</p>}</div>{importBtn}</div></>
 const key=(i:number)=>'strategy:'+current.uid+':'+i
 const linked=(i:number)=>s.tasks.find(t=>t.externalId===key(i))
 function create(){
  if(!row||!date||linked(row)||!c![41][row][1].trim())return
  const [period,title,description]=c![41][row]
  s.addTask({title,description:period+' · '+description,project:'Входящие',priority:'Средний',deadline:date,goalId:goal,externalId:key(row)})
  pick(0);msg('Задача добавлена в «Порядок»')
 }
 function save(){
  if(!draft||!book)return
  if(draft.cells[41].slice(1).some(r=>!r[1].trim())){msg('Укажи действие для каждого срока.');return}
  const changes=draft.cells[41].map((r,i)=>({i,r,t:linked(i)})).filter(({t,r,i})=>t&&JSON.stringify(r)!==JSON.stringify(book.cells[41][i]))
  function apply(){
   const tasks=s.tasks.map(t=>{
    const item=changes.find(x=>x.t?.id===t.id)
    if(!item)return t
    const r=item.r
    return {...t,title:r[1],description:r[0]+' · '+r[2],updatedAt:Date.now()}
   })
   usePlanner.setState({strategyBook:JSON.stringify(draft),tasks})
   edit(null);msg('Изменения сохранены')
  }
  if(changes.length)ask({text:'Обновить название и описание связанных задач в «Порядке»? Сроки и отметки сохранятся.',yes:apply})
  else apply()
 }
 function field(i:number,r=0,j=0){
  const value=c![i][r][j]
  if(!draft)return value
  return <textarea className="folio-input" aria-label={'Текст '+i+' '+r+' '+j} rows={Math.min(10,Math.max(1,Math.ceil(value.length/(tables.includes(i)?26:68))))} value={value} onChange={e=>{
   const copy=structuredClone(draft);copy.cells[i][r][j]=e.target.value;edit(copy)
  }}/>
 }
 function extra(key:'humanity'|'guide'|'proof',fallback:string){
  const value=current![key]??fallback
  return draft?<textarea className="folio-input" rows={5} value={value} onChange={e=>edit({...draft,[key]:e.target.value})}/>:value
 }
 function block(i:number){
  if(i===3)return <div key={i} className="tenet"><h3>Миссия человечества</h3><p>{extra('humanity',common)}</p><h3>{field(i)}</h3></div>
  if(i===11&&!draft)return <ol key={i} className="aims">{c![i][0][0].split('\n').map((x,k)=><li key={k}>{x}</li>)}</ol>
  if(i===12&&!c![i][0][0])return null
  if(i===16&&!draft)return <div key={i}><p>{extra('guide','Выбери цель на схеме. Проследи её связи и назначь одно действие, которое приблизит тебя к ней.')}</p><Constellation names={c![16][0]} uid={current!.uid}/></div>
  if(i===78)return <div key={i}><h3>Одно свидетельство за неделю</h3><p>{extra('proof','Вспомни один случай, когда твоя помощь позволила другому человеку действовать самостоятельно.')}</p>{!draft&&<Journal/>}<h3>{field(i)}</h3></div>
  if(i===17&&draft)return <div key={i}>{extra('guide','Выбери цель и назначь действие.')}<h3>{field(i)}</h3></div>
  if(i===16)return <div className="folio-map" key={i}>{[[0,1,2],[3],[4],[5],[6,7],[8],[9]].map((level,l)=><div key={l}>{level.map(j=><span key={j}>{field(i,0,j)}</span>)}</div>)}</div>
  if(tables.includes(i))return <div key={i} className="folio-scroll"><table><thead><tr>{c![i][0].map((_,j)=><th key={j}>{field(i,0,j)}</th>)}</tr></thead>
   <tbody>{c![i].slice(1).map((cells,k)=><tr key={k}>{cells.map((v,j)=><td key={j}>{field(i,k+1,j)}
   {i===59&&j===1&&!draft&&<div className="folio-bar"><div style={{width:Math.min(100,Math.max(0,parseFloat(v)||0))+'%'}}/></div>}
   {i===41&&j===0&&!draft&&(linked(k+1)?<small>{linked(k+1)!.status}</small>:<button onClick={()=>{pick(k+1);when(dayKey());target('')}}>+ В задачи</button>)}</td>)}</tr>)}</tbody></table></div>
  if(i===0||[13,19,27,37,43,55,67].includes(i))return null
  if(i===1||i===titleIds[page])return <h2 key={i}>{field(i)}</h2>
  if(i===ranges[page])return <div key={i} className="folio-cap">{draft?field(i):c![i][0][0].replace(/^[0-9]+ *[/] */,'')}</div>
  if(subtitles.includes(i))return <h3 key={i}>{field(i)}</h3>
  if([2,12,26,42,54,82].includes(i))return <blockquote key={i}>{field(i)}</blockquote>
  return <p key={i} className={i>=71&&i<=75?'folio-question':''}>{field(i)}</p>
 }
 return <>{cover}<div className="folio manuscript" ref={top}>{input}{prompt}
 <nav aria-label="Разделы стратегии"><strong>Оглавление</strong>{chapters.map((label,i)=><button key={i} aria-current={page===i?'page':undefined} disabled={!!draft} onClick={()=>jump(i)}><span>0{i+1}</span>{label}</button>)}<div className="index-bottom">{!draft&&<>{importBtn}{personal&&<button onClick={loadPersonal}>Открыть новую редакцию</button>}</>}</div></nav>
 <div className="folio-paper">
 <div className="folio-tools"><span>ГЛАВА　0{page+1}　 /　08</span>{draft?<><button onClick={()=>{edit(null);msg('')}}>Отмена</button><button className="folio-btn" onClick={save}>Сохранить раздел</button></>:<button className="folio-btn" onClick={()=>{edit(structuredClone(current));msg('')}}>Править раздел</button>}</div>
 {note&&<small role="status">{note}</small>}
 {c.slice(ranges[page],ranges[page+1]).map((_,i)=>block(i+ranges[page]))}
 {draft?<button className="folio-btn" onClick={save}>Сохранить раздел</button>:<footer>{page>0&&<button onClick={()=>jump(page-1)}>← Назад</button>}<button onClick={()=>jump((page+1)%8)}>{chapters[(page+1)%8]} →</button></footer>}
 </div>

 {row>0&&<Modal title="Добавить в «Порядок»" onClose={()=>pick(0)}><p>{c[41][row][1]}</p><p className="my-3 text-mist">{c[41][row][2]}</p>
 <label>Срок<input type="date" className={inputClass} value={date} onChange={e=>when(e.target.value)}/></label>
 <label>Цель<select className={inputClass} value={goal} onChange={e=>target(e.target.value)}><option value="">Без связи</option>{s.goals.map(g=><option key={g.id} value={g.id}>{g.title}</option>)}</select></label>
 <button disabled={!date} className="folio-btn mt-4" onClick={create}>Создать задачу</button></Modal>}
 </div></>
}
