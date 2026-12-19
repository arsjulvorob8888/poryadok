const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto')
const {check,download,newer}=require('./app/update.cjs'),{validate,open}=require('./app/db.cjs')
async function run(){
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'ztest-'))
 let db=open(tmp)
 const rows=(n)=>Array.from({length:n},(_,i)=>({id:String(i),title:'Запись '+i}))
 const old={tasks:rows(84),routine:rows(23),contacts:rows(38),goals:rows(3),spans:rows(280),books:rows(30),xp:2692,mission:'Путь',strategyText:'Замысел'}
 db.save(old);db.backup();db.close()
 db=open(tmp);assert.deepEqual(db.load(),old)
 db.backup('before-update');db.exportFile(path.join(tmp,'test.json'))
 assert.deepEqual(JSON.parse(fs.readFileSync(path.join(tmp,'test.json'))).data,old)
 assert.throws(()=>db.save({tasks:[],goals:[]}));assert.deepEqual(db.load(),old)
 db.save({...old,xp:3000});db.backup('before-import');db.save(JSON.parse(fs.readFileSync(path.join(tmp,'test.json'))).data);assert.deepEqual(db.load(),old);db.close()
 console.log('SQLite: restore, backup, preservation and rejected invalid data OK')
 const body=Buffer.from('test-only'),digest='sha256:'+crypto.createHash('sha256').update(body).digest('hex')
 const release={tag_name:'poryadok-v2.0.3',assets:[{name:'Poryadok-2.0.3-Setup.exe',id:10,digest,size:body.length}]}
 const fake=async u=>({ok:true,json:async()=>u.includes('/releases?')?[release]:{id:1425408544,owner:{id:324925813}}})
 const {transport}=require("./app/update.cjs")
 const fail=async()=>{throw new TypeError("fetch failed",{cause:{code:"ENOTFOUND"}})}
 const testUrl="https://api.github.com/"
 assert.equal((await check("2.0.2",transport(fail,fake))).v,"2.0.3")
 await assert.rejects(transport(fail,fail)(testUrl,{}),/DNS.*ENOTFOUND/)
 await assert.rejects(transport(async()=>new Response("",{status:429}),fake)(testUrl,{}),/лимит.*429/)
 await assert.rejects(transport(async()=>{throw Error("net::ERR_CERT_INVALID")},fake)(testUrl,{}),/ERR_CERT_INVALID/)
 const info=await check('2.0.2',fake)
 assert.equal(info.v,'2.0.3');assert.equal(await check('2.0.3',fake),undefined)
 const mock=b=>async()=>({ok:true,url:'https://test.invalid/',body:new Response(b).body})
 await assert.rejects(download(info,tmp,mock('corrupted')))
 await assert.rejects(download(info,tmp,mock('abc')))
 const dest=await download(info,tmp,mock(body));assert.deepEqual(fs.readFileSync(dest),body)
 await assert.rejects(check('1.0.0',async()=>({ok:true,json:async()=>({id:1})})))
 console.log('Update: newer version, source, digest, length, rejection and download OK')
 fs.rmSync(tmp,{recursive:true})
}
run().catch(e=>{console.error(e);process.exit(1)})

async function testWeb(){
 const {webCheck}=require('./app/update.cjs')
 const url='https://github.com/arsjulvorob8888/poryadok/releases'
 let apiCalls=0
 const meta={version:'2.0.5',size:44,sha256:'a'.repeat(64)}
 const get=async u=>{
  if(u.startsWith('https://api.')){apiCalls++;throw Error('HTTP 403')}
  if(u===url+'/latest')return {ok:true,url:url+'/tag/poryadok-v2.0.5',text:async()=>'<meta name="octolytics-dimension-repository_id" content="1425408544"><meta name="octolytics-dimension-user_id" content="324925813"></head>'}
  assert.equal(u,url+'/download/poryadok-v2.0.5/poryadok.json')
  return {ok:true,url:u,json:async()=>meta}
 }
 assert.equal(await check('2.0.5',get),undefined)
 assert.equal((await check('2.0.4',get)).web,true)
 assert.equal(apiCalls,0)
 meta.sha256='invalid'
 await assert.rejects(webCheck('2.0.4',get),/параметры/)
 console.log('Web check without API OK')
}
testWeb().catch(e=>{console.error(e);process.exit(1)})
