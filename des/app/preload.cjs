const {contextBridge,ipcRenderer}=require('electron')
const initial=ipcRenderer.sendSync('initial')
contextBridge.exposeInMainWorld('orbit',{
 personal:initial.personal, fresh:initial.fresh, version:initial.version,
 load:()=>initial.data?{state:initial.data,version:0}:null,
 save:raw=>ipcRenderer.sendSync('save',raw),
 action:kind=>ipcRenderer.invoke('action',kind)
})
ipcRenderer.on('account',()=>{location.hash='/account'})
