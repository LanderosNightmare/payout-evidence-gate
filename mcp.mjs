// Read-only stdio client for the two Knolo tools used in this example.
import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {once} from 'node:events'
import {fileURLToPath} from 'node:url'

export async function session(config, run) {
  const main=fileURLToPath(new URL('./node_modules/@knolo/mcp/bin/knolo-mcp.mjs',import.meta.url))
  const child=spawn(process.execPath,[main,'--config',config],{stdio:['pipe','pipe','inherit']})
  const closed=once(child,'close')
  const lines=createInterface({input:child.stdout,crlfDelay:Infinity})[Symbol.asyncIterator]()
  const deadline=setTimeout(()=>child.kill(),120000)
  let seq=0
  const send=obj=>child.stdin.write(JSON.stringify({jsonrpc:'2.0',...obj})+'\n')
  async function request(method,params) {
    const id=++seq
    send({id,method,params})
    for (;;) {
      const next=await lines.next()
      if (next.done) throw Error('Server exited before responding')
      const msg=JSON.parse(next.value)
      if (msg.id!==id) continue
      if (msg.error || msg.result?.isError) throw Error('Unexpected MCP response to '+method)
      return msg.result.structuredContent ?? msg.result
    }
  }
  try {
    await request('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'payout-review',version:'1.0.0'}})
    send({method:'notifications/initialized'})
    return await run((name,args)=>request('tools/call',{name,arguments:args}))
  } finally {
    child.stdin.end()
    await closed
    clearTimeout(deadline)
  }
}
