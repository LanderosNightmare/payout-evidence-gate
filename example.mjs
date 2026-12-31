import {readFileSync} from 'node:fs'
import {check} from './check.mjs'
const files=process.argv.length>2 ? process.argv.slice(2) :
  ['only-funding','paid','offset'].map(k=>new URL('./fixtures/'+k+'.json',import.meta.url))
for (const file of files) {
  try {console.log(JSON.stringify(check(JSON.parse(readFileSync(file,'utf8')))))}
  catch {console.log(JSON.stringify({status:'HOLD',reason:'INPUT_UNREADABLE'}));process.exitCode=1}
}
