const {app,BrowserWindow,dialog,shell,ipcMain,Menu,session}=require('electron')
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),{spawn}=require('node:child_process')
const {open,validate}=require('./db.cjs'),updates=require('./update.cjs')
// Keep the 2.0.0 SQLite database and Chromium profile across the rename.
const profile=path.join(app.getPath('appData'),'Замысел + Порядок')
fs.mkdirSync(profile,{recursive:true})
app.setPath('userData',profile)
app.setPath('sessionData',profile)
const dir=path.join(app.getPath('userData'),'data'),flag=path.join(dir,'started')
const url=pathToFileURL(path.join(__dirname,'index.html')).href
let win,db,lock=false,restoring=false
if(!app.requestSingleInstanceLock()){app.quit()}else{
app.setAppUserModelId('Ars.Zamisel.Poryadok')
app.on('second-instance',()=>{if(win){win.restore();win.focus()}})
app.whenReady().then(()=>{
 db=open(dir)
 function snapshot(){try{db.backup()}catch(e){dialog.showErrorBox('Ошибка резервного копирования',e.message)}}
 snapshot();setInterval(snapshot,1800000).unref()
 app.on('will-quit',()=>{snapshot();db.close()})
 Menu.setApplicationMenu(Menu.buildFromTemplate([
 {label:'Программа',submenu:[{label:'Кабинет',click:()=>win.webContents.send('account')},{label:'Обновить',click:()=>void action('update').then(s=>{if(s)dialog.showMessageBox(win,{message:s})})},{label:'Папка данных',click:()=>shell.openPath(dir)},{type:'separator'},{label:'Выход',role:'quit'}]},
 {label:'Правка',submenu:[{role:'undo',label:'Отменить'},{role:'redo',label:'Повторить'},{role:'cut',label:'Вырезать'},{role:'copy',label:'Копировать'},{role:'paste',label:'Вставить'},{role:'selectAll',label:'Выделить всё'}]},
 {label:'Вид',submenu:[{role:'zoomIn',label:'Увеличить'},{role:'zoomOut',label:'Уменьшить'},{role:'resetZoom',label:'Исходный размер'},{role:'togglefullscreen',label:'На весь экран'}]}
 ]))
 const local=e=>e.sender===win.webContents&&e.senderFrame===win.webContents.mainFrame&&e.senderFrame.url.split('#')[0]===url
 const localPlan=path.join(__dirname,'personal.docx')
 const personal=fs.existsSync(localPlan)?fs.readFileSync(localPlan).toString('base64'):null
 ipcMain.on('initial',e=>{e.returnValue=local(e)?{personal,data:db.load(),fresh:!fs.existsSync(flag),version:app.getVersion()}:null})
 ipcMain.on('save',(e,raw)=>{if(!local(e)||restoring){e.returnValue=false;return;}try{db.save(JSON.parse(raw));e.returnValue=true}catch(ex){e.returnValue=false;dialog.showErrorBox('Не удалось сохранить изменения',ex.message)}})
 ipcMain.handle('action',(e,k)=>local(e)?action(k):'')
 const confirm=async(message,detail,yes)=>(await dialog.showMessageBox(win,{type:'question',buttons:[yes,'Отмена'],defaultId:1,cancelId:1,message,detail})).response===0
 async function action(k){
  if(lock)return 'Дождись завершения текущей операции.'
  lock=true
  try{
   if(k==='dismiss'){fs.writeFileSync(flag,'1');return ''}
   if(k==='releases')return shell.openExternal('https://github.com/arsjulvorob8888/poryadok/releases/latest')
   if(k==='folder')return shell.openPath(dir)
   if(k==='backup'){if(!db.load())return 'База пока пуста.';db.backup('manual');return 'Копия сохранена в папке данных → backups.'}
   if(k==='export'){
    const f=await dialog.showSaveDialog(win,{defaultPath:'Poryadok-'+new Date().toISOString().slice(0,10)+'.json',filters:[{name:'JSON',extensions:['json']}]})
    if(f.canceled)return ''
    if(!f.filePath.toLowerCase().endsWith('.json'))return 'Выбери файл с расширением .json'
    db.exportFile(f.filePath);return 'Файл сохранён.'
   }
   if(k==='import'){
    const f=await dialog.showOpenDialog(win,{properties:['openFile'],filters:[{name:'Копия Порядка',extensions:['json']}]})
    if(f.canceled)return ''
    const x=JSON.parse(fs.readFileSync(f.filePaths[0],'utf8').replace(/^\uFEFF/,''))
    const data=validate(x.data??x.state??x)
    const info=[['Задачи','tasks'],['Цели','goals'],['Распорядок','routine'],['Контакты','contacts'],['Книги','books'],['Записи времени','spans']].map(([n,k])=>n+' — '+(data[k]?.length||0)).join('\n')
    if(!await confirm('Заменить текущие данные?',info+'\n\nПеред заменой будет создана резервная копия.','Импортировать'))return ''
    db.backup('before-import');db.save(data);fs.writeFileSync(flag,'1');restoring=true;win.webContents.once('did-finish-load',()=>{restoring=false});win.reload();return ''
   }
   if(k==='update'){
    const get=updates.transport(updates.electronGet)
    const info=await updates.check(app.getVersion(),get)
    if(!info)return 'Проверка завершена. Установлена последняя версия.'
    if(!await confirm('Доступна версия '+info.v,'Скачать с GitHub ('+Math.ceil(info.size/1048576)+' МБ), сохранить копию и перезапустить программу?','Обновить'))return ''
    const dest=fs.mkdtempSync(path.join(app.getPath('temp'),'Poryadok-'))
    const exe=await updates.download(info,dest,get)
    db.backup('before-update')
    const child=spawn(exe,['/S','/UPDATE'],{detached:true,stdio:'ignore',windowsHide:true})
    await new Promise((ok,fail)=>{child.once('spawn',ok);child.once('error',fail)})
    child.unref();app.quit();return ''
   }
   return ''
  }catch(e){return 'Операция не завершена. '+(e.message==='fetch failed'?'Проверь подключение к GitHub.':e.message)}finally{lock=false}
 }
 session.defaultSession.setPermissionRequestHandler((_w,_p,cb)=>cb(false))
 win=new BrowserWindow({width:1320,height:940,minWidth:750,minHeight:560,backgroundColor:'#070c16',show:false,webPreferences:{preload:path.join(__dirname,'preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true}})
 win.webContents.on('will-navigate',e=>e.preventDefault())
 win.webContents.setWindowOpenHandler(({url})=>{if(/^https?:\/\//i.test(url))void shell.openExternal(url);return {action:'deny'}})
 win.once('ready-to-show',()=>win.show())
 return win.loadURL(url)
}).catch(e=>{dialog.showErrorBox('Порядок',e.message);app.quit()})
}
