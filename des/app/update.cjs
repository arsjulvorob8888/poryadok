const {createHash}=require('node:crypto'),fs=require('node:fs'),path=require('node:path'),{Readable,Transform}=require('node:stream'),{pipeline}=require('node:stream/promises')
const base='https://api.github.com/repos/arsjulvorob8888/poryadok'
function newer(a,b){
 if(!/^\d+\.\d+\.\d+$/.test(a))return false
 let v=a.split('.').map(Number),w=b.split('.').map(Number)
 for(let i=0;i<3;i++)if(v[i]!==w[i])return v[i]>w[i]
 return false
}
async function check(version,get=fetch){
 const api=async u=>{let r=await get(base+u,{headers:{Accept:'application/vnd.github+json','User-Agent':'Poryadok-Desktop'},redirect:'error',signal:AbortSignal.timeout(15000)})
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
 const r=await get(base+'/releases/assets/'+info.id,{headers:{Accept:'application/octet-stream','User-Agent':'Poryadok-Desktop'},signal:AbortSignal.timeout(300000)})
 if(!r.ok||!r.url.startsWith('https://'))throw Error('Загрузка прервана')
 const h=createHash('sha256');let n=0
 const file=path.join(dir,info.name)
 const stream=new Transform({transform(chunk,_,cb){n+=chunk.length;if(n>info.size)return cb(Error('Размер не совпал'));h.update(chunk);cb(null,chunk)}})
 try{await pipeline(Readable.fromWeb(r.body),stream,fs.createWriteStream(file,{flags:'wx'}))
 if(n!==info.size||h.digest('hex')!==info.hash)throw Error('Контрольная сумма обновления не совпала.')
 return file}catch(e){fs.rmSync(file,{force:true});throw e}
}
module.exports={check,download,newer}
