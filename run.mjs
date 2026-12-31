import {join} from 'node:path'
import {root,build,sandbox,processRules} from './workflow.mjs'
import {mkdtempSync} from 'node:fs'
const out=mkdtempSync(join(root,'replay-'))
await sandbox(async work=>{
  build(out,work)
  await processRules(out,work,{create:true})
})
console.log('Fresh local results written to',out)
