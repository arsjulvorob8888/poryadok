import {useState} from 'react'
const b='rounded-full border border-line bg-panel-2 px-4 py-2 text-sm text-cream'
export function BackupStatus(){
 const [msg,set]=useState(''),[busy,wait]=useState(false)
 async function run(a){wait(true);try{set(await window.orbit.action(a))}finally{wait(false)}}
 return <div className="space-y-4"><p className="text-sm text-mist">Изменения сохраняются в общей базе SQLite. Копии создаются при запуске, перед импортом и обновлением, а также каждые 30 минут при наличии изменений.</p>
 <div className="flex flex-wrap gap-2">{[['import','Импорт JSON'],['export','Скачать файл JSON'],['backup','Создать копию'],['folder','Папка данных']].map(([key,text])=><button key={key} disabled={busy} className={b} onClick={()=>run(key)}>{text}</button>)}</div>
 {msg&&<p role="status" className="text-gold">{msg}</p>}</div>
}
export function Updates(){
 const [msg,set]=useState(''),[busy,wait]=useState(false)
 return <section className="space-y-4 rounded-card border border-line bg-panel p-6">
 <h2 className="font-display text-2xl">Версия {window.orbit.version}</h2>
 <p className="text-sm text-mist">Проверить обновления в arsjulvorob8888/poryadok на GitHub. Перед установкой появится запрос на перезапуск.</p>
 <button className="rounded-full bg-gold px-6 py-3 font-bold text-ink" disabled={busy} onClick={async()=>{wait(true);set('');try{set(await window.orbit.action('update'))}finally{wait(false)}}}>{busy?'Проверка и загрузка…':'Обновить'}</button>
 <button className={b+" ml-2"} disabled={busy} onClick={()=>window.orbit.action("releases")}>Открыть релизы в браузере</button>
 {msg&&<p role="status" className="text-gold">{msg}</p>}</section>
}
