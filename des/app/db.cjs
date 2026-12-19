const fs=require('node:fs'),path=require('node:path'),{DatabaseSync}=require('node:sqlite'),{randomUUID}=require('node:crypto')
const lists='projects boards labels timeCats scoreOff routine tasks spans goals contacts personNotes ideas books habits'.split(' ')
const fields=[...lists,'reflections','strategyBook','strategyText','mission','xp','sound','catProject','routineDone','scores','pomo']
function validate(d){
 if(!d||!Array.isArray(d.tasks)||!Array.isArray(d.goals)||!Array.isArray(d.routine))throw Error('Нужен файл из кабинета программы «Порядок».')
 const out={}
 for(const k of fields){
  if(!Object.hasOwn(d,k))continue
  const v=d[k]
  if(lists.includes(k)){
   const strings=['projects','timeCats','scoreOff'].includes(k)
   if(!Array.isArray(v)||v.some(x=>strings?typeof x!=='string':!x||typeof x!=='object'||Array.isArray(x)))throw Error('Повреждён раздел '+k)
  }else if(['strategyText','mission','reflections','strategyBook'].includes(k)?typeof v!=='string':k==='sound'?typeof v!=='boolean':k==='xp'?!Number.isFinite(v):!v||typeof v!=='object'||Array.isArray(v))throw Error('Неверные данные '+k)
  out[k]=v
 }
 for(const k of ['tasks','goals'])if(out[k].some(x=>typeof x.id!=='string'||typeof x.title!=='string'))throw Error('Проверь записи '+k)
 return out
}
function open(dir){
 const copies=path.join(dir,'backups')
 fs.mkdirSync(copies,{recursive:true})
 const db=new DatabaseSync(path.join(dir,'zamisel.db'))
 db.exec('PRAGMA synchronous=FULL; PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS sections(name TEXT PRIMARY KEY, payload TEXT NOT NULL CHECK(json_valid(payload)));')
 if(db.prepare('PRAGMA quick_check').get().quick_check!=='ok')throw Error('Ошибка проверки базы SQLite')
 const read=db.prepare('SELECT * FROM sections'),put=db.prepare('INSERT OR REPLACE INTO sections VALUES (?,?)')
 function load(){let obj=Object.fromEntries(read.all().map(x=>[x.name,JSON.parse(x.payload)]));return Object.keys(obj).length?validate(obj):null}
 let dirty=!!load()
 function save(d){
  const next=validate(d)
  const prev=new Map(read.all().map(x=>[x.name,x.payload]))
  db.exec('BEGIN IMMEDIATE')
  try{
   for(const [k,v] of Object.entries(next)){const s=JSON.stringify(v);if(s!==prev.get(k)){put.run(k,s);dirty=true}prev.delete(k)}
   for(const name of prev.keys())if(fields.includes(name))db.prepare('DELETE FROM sections WHERE name=?').run(name)
   db.exec('COMMIT')
  }catch(e){db.exec('ROLLBACK');throw e}
 }
 function exportFile(file){
  const data=load();if(!data)throw Error('База пока пуста')
  const tmp=file+'.'+randomUUID()+'.tmp'
  fs.writeFileSync(tmp,JSON.stringify({app:'Poryadok',version:2,savedAt:new Date().toISOString(),data}),{flag:'wx'})
  fs.renameSync(tmp,file)
 }
 function backup(kind='auto'){
  if(kind==='auto'&&!dirty||!load())return
  const stamp=new Date().toISOString().replaceAll(':','-')
  exportFile(path.join(copies,kind+'-'+stamp+'-'+randomUUID()+'.json'))
  dirty=false
  const a=fs.readdirSync(copies).filter(f=>/^auto-\d{4}-\d\d-\d\dT[0-9.Z-]+-[\da-f-]{36}\.json$/.test(f)).sort().reverse()
  const dates=new Set()
  a.forEach((f,i)=>{let day=f.slice(5,15);if(i>=30&&(dates.has(day)||dates.size>=30))fs.unlinkSync(path.join(copies,f));dates.add(day)})
 }
 return {load,save,backup,exportFile,close(){db.close()}}
}
module.exports={open,validate}
