// Only the six bundled, synthetic policy files go into the image.
import {mkdtempSync,readFileSync,writeFileSync,mkdirSync,rmSync,copyFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {queries,gate} from './check.mjs'
import {session} from './mcp.mjs'
export const root=fileURLToPath(new URL('.',import.meta.url))
const read=p=>readFileSync(p,'utf8')
const load=p=>JSON.parse(read(p))
const save=(p,obj)=>writeFileSync(p,JSON.stringify(obj,null,2)+'\n')
const loc=(tool)=>join(root,'node_modules','@knolo',tool==='knolo'?'cli':'box','bin',tool+'.mjs')
const cli=(tool,...args)=>execFileSync(process.execPath,[loc(tool),...args],{encoding:'utf8',timeout:30000})
const command=(...args)=>JSON.parse(cli('knolo',...args))
const digest=p=>createHash('sha256').update(readFileSync(p)).digest('hex')
const keys=Object.keys(queries)
const cases=['only-funding','paid','offset']
export async function sandbox(fn){
  const work=mkdtempSync(join(tmpdir(),'payout-check-'))
  try{return await fn(work)} finally{rmSync(work,{recursive:true,force:true})}
}
export function build(dir,work) {
  const src=join(work,'policy'), cfg=join(work,'config.json'), box=join(work,'box'), out=join(work,'export')
  mkdirSync(src)
  for(const k of keys)copyFileSync(join(root,'policy',k+'.md'),join(src,k+'.md'))
  save(cfg,{output:box,grokHome:work,agentId:'box',agents:['box'],autoRebuild:false,
    scopes:{files:{roots:[src]},skills:{roots:[]},transcripts:{roots:[]},memory:{roots:[]}}})
  const status=JSON.parse(cli('knolo-box','build','--config',cfg))
  assert.deepEqual(status.map(s=>s.id),['files'])
  cli('knolo-box','export','--config',cfg,'--scope','files','--license','Apache-2.0','--out',out)
  const report=load(join(out,'export-report.json'))
  assert.equal(report.ok,true)
  assert.equal(report.images.length,1)
  assert.deepEqual(report.overrides,[])
  assert.deepEqual(report.findings,[])
  const {sha256,stateRoot,chunks}=report.images[0]
  assert.equal(chunks,keys.length)
  mkdirSync(dir,{recursive:true})
  copyFileSync(join(out,'files.v5'),join(dir,'files.v5'))
  copyFileSync(join(box,'policy.json'),join(dir,'policy.json'))
  save(join(dir,'pin.json'),{sha256,stateRoot,chunks})
}
export function mount(dir,work){
  const pack=join(dir,'files.v5'),pin=load(join(dir,'pin.json')),config=join(work,'mcp.json')
  assert.equal(digest(pack),pin.sha256,'Unexpected image')
  assert.equal(pin.chunks,keys.length)
  save(config,{agentId:'box',auditDir:join(work,'audit'),mounts:[{
    id:'files',path:pack,sha256:pin.sha256,stateRoot:pin.stateRoot,policyPath:join(dir,'policy.json'),
    principal:'box:reader',agents:['box']}]})
  return {pack,pin,config}
}
export async function retrieve(call,key,pin) {
  const result=await call('knolo_search',{query:queries[key],imageIds:['files'],limit:keys.length})
  const full=result.hits.filter(h=>h.match==='all')
  assert.equal(full.length,1,'Need one exact match for '+key)
  const {imageId,objectId,stateRoot,receiptId}=full[0]
  assert.equal(imageId,'files')
  assert.equal(stateRoot,pin.stateRoot)
  const row=await call('knolo_get',{imageId,objectId,stateRoot})
  const expected=read(join(root,'policy',key+'.md')).replaceAll('\r\n','\n').trim()
  const [header,...parts]=row.content.split('\n\n')
  assert.equal(header.split('\n')[0],'source: policy/'+key+'.md')
  assert.equal(parts.join('\n\n').trim(),expected,'Rule differs from its pinned source')
  return {objectId,receiptId}
}
function checked(key,path,pack,pin,objectId) {
  const verify=command('receipt','verify',path,'--pack',pack)
  assert.equal(verify.ok,true)
  assert.equal(verify.integrity,'record-and-replay')
  assert.equal(verify.decision,'allow')
  assert.equal(verify.principal,'box:reader')
  assert.equal(verify.byteSha256,pin.sha256)
  assert.equal(verify.stateRoot,pin.stateRoot)
  const rec=load(path).receipt
  assert.equal(rec.query,queries[key])
  assert.equal(rec.match,'all')
  assert.equal(rec.queryResult.hits[0].objectId,objectId)
  assert.equal(rec.authorization.allowedHits[0].objectId,objectId)
  const cite=command('receipt','cite',path,'--pack',pack)
  assert.equal(cite.version,'knolo-verified-answer-v1')
  assert.equal(cite.bundleSha256,'sha256-'+digest(path))
  assert.equal(cite.pack.stateRoot,pin.stateRoot)
  assert.equal(cite.pack.byteSha256,pin.sha256)
  return {verify,cite}
}
export async function processRules(dir,work,{create=false}={}) {
  const {pack,pin,config}=mount(dir,work)
  const proofs=new Map()
  await session(config,async call=>{
    for(const key of keys) {
      const fresh=await retrieve(call,key,pin)
      const path=join(dir,key+'.bundle.json'),log=join(dir,key+'.proof.json')
      if(create)command('receipt','export',fresh.receiptId,'--config',config,'--out',path)
      const proof=checked(key,path,pack,pin,fresh.objectId)
      if(create)save(log,proof)
      else assert.deepEqual(load(log),proof)
      proofs.set(key,{objectId:fresh.objectId,bundleSha256:proof.cite.bundleSha256})
      console.log(key,'verified',proof.verify.integrity,'and cited')
    }
  })
  const outputs={}
  for(const name of cases){
    const src=join(root,'fixtures',name+'.json')
    const decision=gate(load(src),proofs)
    outputs[name]={inputSha256:digest(src),decision}
    console.log(name,decision.status,decision.operatingMinor??decision.reason)
  }
  assert.equal(outputs['only-funding'].decision.operatingMinor,'0')
  assert.equal(outputs.paid.decision.operatingMinor,'26725')
  assert.equal(outputs.offset.decision.reason,'MISSING_ROW')
  const results=join(dir,'decisions.json')
  if(create)save(results,outputs)
  else assert.deepEqual(outputs,load(results))
  return outputs
}
