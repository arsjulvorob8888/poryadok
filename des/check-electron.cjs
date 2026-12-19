// Integration check with the real Chromium network stack. Never execute the download.
const {app}=require('electron')
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {electronGet,transport,directCheck,download,check}=require('./app/update.cjs')
app.whenReady().then(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'poryadok-test-'))
 try{
  const send=transport(electronGet,async()=>{throw Error('Unexpected fallback')})
  async function get(url,options){
   assert.equal(new URL(url).hostname,'github.com')
   const response=await send(url,options)
   console.log('HTTP',response.status,new URL(response.url).hostname)
   return response
  }
  const info=await directCheck('0.0.0',get)
  assert.ok(info?.web)
  await download(info,dir,get)
  assert.equal(await check(info.v,get),undefined)
  console.log('Electron verified',info.v,info.size,info.hash)
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}).then(()=>app.exit(0),e=>{console.error(e.message);app.exit(1)})
