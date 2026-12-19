const {createHash}=require('node:crypto'),fs=require('node:fs'),path=require('node:path'),{Readable,Transform}=require('node:stream'),{pipeline}=require('node:stream/promises')
const base='https://api.github.com/repos/arsjulvorob8888/poryadok'
function newer(a,b){
 if(!/^\d+\.\d+\.\d+$/.test(a))return false
 let v=a.split('.').map(Number),w=b.split('.').map(Number)
 for(let i=0;i<3;i++)if(v[i]!==w[i])return v[i]>w[i]
 return false
}
async function apiCheck(version,get=fetch){
 const api=async u=>{let r=await get(base+u,{headers:{Accept:'application/vnd.github+json','User-Agent':'Poryadok-Desktop'},redirect:'error',signal:AbortSignal.timeout(25000)})
 if(!r.ok)throw Error('Источник обновлений пока недоступен. Код '+r.status);return r.json()}
 const repo=await api('')
 if(repo.id!==1425408544||repo.owner?.id!==324925813)throw Error('Не удалось подтвердить источник обновлений.')
 const list=await api('/releases?per_page=100')
 let best
 for(const x of list){
  if(x.draft||x.prerelease||!/^(?:zamisel|poryadok)-v\d+\.\d+\.\d+$/.test(x.tag_name))continue
  const v=x.tag_name.split('-v')[1]
  if(!newer(v,best?.v||version))continue
  const name='Poryadok-'+v+'-Setup.exe', legacy='ZAMISEL-PORYADOK-'+v+'-Setup.exe'
  const asset=x.assets.find(a=>a.name===name)??x.assets.find(a=>a.name===legacy)
  if(!asset||!/^sha256:[0-9a-f]{64}$/.test(asset.digest)||asset.size<1||asset.size>500000000||!Number.isSafeInteger(asset.id))throw Error('У релиза нет проверяемого установщика.')
  best={v,name,id:asset.id,hash:asset.digest.slice(7),size:asset.size}
 }
 return best
}
async function download(info,dir,get=fetch){
 const r=await get(info.web?web+'/download/poryadok-v'+info.v+'/'+info.name:base+'/releases/assets/'+info.id,{headers:{Accept:'application/octet-stream','User-Agent':'Poryadok-Desktop'},signal:AbortSignal.timeout(300000)})
 if(!r.ok||!r.url.startsWith('https://'))throw Error('Загрузка прервана')
 const h=createHash('sha256');let n=0
 const file=path.join(dir,info.name)
 const stream=new Transform({transform(chunk,_,cb){n+=chunk.length;if(n>info.size)return cb(Error('Размер не совпал'));h.update(chunk);cb(null,chunk)}})
 try{await pipeline(Readable.fromWeb(r.body),stream,fs.createWriteStream(file,{flags:'wx'}))
 if(n!==info.size||h.digest('hex')!==info.hash)throw Error('Контрольная сумма обновления не совпала.')
 return file}catch(e){fs.rmSync(file,{force:true});throw e}
}
module.exports={check,download,newer}

// Use Chromium's system proxy and trust store first. Only retry transport failures.
function codeOf(error){
 const cause=error.cause||error
 return cause.errors?.[0]?.code||cause.code||error.message?.match(/ERR_[A-Z_]+/)?.[0]||error.name||'NETWORK'
}
function transport(system,secondary=fetch){
 return async(url,options)=>{
  const codes=[]
  for(const send of [system,secondary]){
   try{
    const response=await send(url,{...options,credentials:'omit',cache:'no-store'})
    if(!response.ok){
     const status=response.status
     const limit=status===429||(status===403&&response.headers?.get('x-ratelimit-remaining')==='0')
     const message=limit?'Исчерпан лимит GitHub. Повтори проверку позже.':'GitHub отклонил запрос.'
     throw Object.assign(new Error(message+' HTTP '+status),{http:true})
    }
    return response
   }catch(e){
    if(e.http)throw e
    const code=String(codeOf(e))
    codes.push(code)
    if(/CERT|TLS|SSL|PROXY|TUNNEL/.test(code))break
   }
  }
  const detail=[...new Set(codes)].join(', ')
  const hint=/CERT|TLS|SSL/.test(detail)?'Не удалось проверить защищённое соединение. Проверь дату и время Windows.':
   /PROXY|TUNNEL/.test(detail)?'Проверь настройки прокси Windows.':
   /ENOTFOUND|NAME_NOT_RESOLVED|EAI_AGAIN/.test(detail)?'Не удалось найти адрес GitHub. Проверь DNS.':
   /TIME|Timeout/.test(detail)?'GitHub не ответил вовремя. Повтори попытку позже.':
   'Не удалось подключиться к GitHub.'
  throw Error(hint+' '+new URL(url).hostname+' ('+detail+').')
 }
}
module.exports.transport=transport

const web='https://github.com/arsjulvorob8888/poryadok/releases'
async function webCheck(version,get){
 const page=await get(web+'/latest',{signal:AbortSignal.timeout(18000)})
 if(!page.ok||!page.url.startsWith(web+'/tag/poryadok-v')) throw Error('Не удалось прочитать страницу релиза.')
 const v=page.url.slice((web+'/tag/poryadok-v').length)
 if(!/^\d+\.\d+\.\d+$/.test(v))throw Error('Неизвестный формат версии.')
 const head=(await page.text()).split('</head>')[0]
 const id=key=>head.match(new RegExp('<meta\\s+name="octolytics-dimension-'+key+'"\\s+content="(\\d+)"'))?.[1]
 if(id('repository_id')!=='1425408544'||id('user_id')!=='324925813')throw Error('Не удалось подтвердить владельца релиза.')
 if(!newer(v,version))return
 const response=await get(web+'/download/poryadok-v'+v+'/poryadok.json',{signal:AbortSignal.timeout(18000)})
 if(!response.ok||!response.url.startsWith('https://'))throw Error('Нет сведений об установщике.')
 const {version:published,sha256:hash,size}=await response.json()
 if(published!==v||typeof hash!=='string'||!/^[a-f0-9]{64}$/.test(hash)||!Number.isSafeInteger(size)||size<1||size>500000000)throw Error('Неверные параметры установщика.')
 return {web:true,v,name:'Poryadok-'+v+'-Setup.exe',hash,size}
}
async function check(version,get=fetch){
 try{return await directCheck(version,get)}catch{/* Older releases can lack the manifest. */}
 try{return await webCheck(version,get)}
 catch(first){
  try{return await apiCheck(version,get)}
  catch(second){throw Error('Страница релиза — '+first.message+' API — '+second.message)}
 }
}
module.exports.webCheck=webCheck

// Electron session.fetch returns a Response with an empty URL even after a redirect.
function electronGet(url,opts={}){
 return new Promise((resolve,reject)=>{
  const request=require('electron').net.request({url,redirect:'manual',credentials:'omit'})
  let current=url,hops=0
  for(const [key,value] of Object.entries(opts.headers||{}))request.setHeader(key,value)
  request.setHeader('Cache-Control','no-cache')
  const stop=()=>{reject(opts.signal.reason);request.abort()}
  if(opts.signal?.aborted)return stop()
  opts.signal?.addEventListener('abort',stop,{once:true})
  request.on('close',()=>opts.signal?.removeEventListener('abort',stop))
  request.on('error',reject)
  request.on('redirect',(_status,_method,next)=>{
   const target=new URL(next,current)
   if(opts.redirect==='error'||++hops>6||target.protocol!=='https:'||!['github.com','release-assets.githubusercontent.com','objects.githubusercontent.com'].includes(target.hostname)){
    reject(Error('Недопустимое перенаправление GitHub'));request.abort();return
   }
   current=target.href
   request.followRedirect()
  })
  request.on('response',incoming=>{
   const status=incoming.statusCode
   const response=new Response([204,205,304].includes(status)?null:Readable.toWeb(incoming),{status,headers:incoming.headers})
   Object.defineProperty(response,'url',{value:current})
   resolve(response)
  })
  request.end()
 })
}
module.exports.electronGet=electronGet

async function directCheck(version,get){
 const response=await get(web+'/latest/download/poryadok.json',{signal:AbortSignal.timeout(18000)})
 const dest=new URL(response.url)
 if(!response.ok||dest.origin!=='https://release-assets.githubusercontent.com'||!dest.pathname.startsWith('/github-production-release-asset/1425408544/'))throw Error('Неизвестный источник файла версии.')
 const {version:v,sha256:hash,size}=await response.json()
 if(typeof v!=='string'||!/^\d+\.\d+\.\d+$/.test(v)||typeof hash!=='string'||!/^[a-f0-9]{64}$/.test(hash)||!Number.isSafeInteger(size)||size<1||size>500000000)throw Error('Ошибка файла версии.')
 if(!newer(v,version))return
 const info=await webCheck(version,get)
 if(!info||info.v!==v||info.hash!==hash||info.size!==size)throw Error('Данные выпуска не совпали.')
 return info
}
module.exports.directCheck=directCheck
