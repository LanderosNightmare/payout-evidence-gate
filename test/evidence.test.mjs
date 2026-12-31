import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cpSync,copyFileSync,writeFileSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {root,sandbox,processRules} from '../workflow.mjs'

for (const [name,edit,pattern] of [
  ['A different image is refused before the server starts',dir=>{
    const p=join(dir,'files.v5')
    const b=readFileSync(p)
    b[b.length-1]^=1
    writeFileSync(p,b)
  },/Unexpected image/],
  ['A valid receipt for another rule cannot authorize a substituted query',dir=>{
    for(const ext of ['bundle','proof'])copyFileSync(join(dir,'pipeline.'+ext+'.json'),join(dir,'boundary.'+ext+'.json'))
  },/outside capital/],
  ['A modified recorded citation is rejected',dir=>{
    const p=join(dir,'boundary.proof.json')
    const proof=JSON.parse(readFileSync(p))
    proof.cite.bundleSha256='unrelated'
    writeFileSync(p,JSON.stringify(proof))
  },/unrelated/]
])test(name,()=>sandbox(async work=>{
  const copy=join(work,'copy')
  cpSync(join(root,'reference'),copy,{recursive:true})
  edit(copy)
  await assert.rejects(processRules(copy,work),pattern)
}))
