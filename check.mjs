// One closed reporting window on one cash account. Monetary fields are minor units.
import {isDeepStrictEqual} from 'node:util'
export const queries = Object.freeze({
  boundary: 'outside capital', pipeline: 'unpaid opportunities', precision:'integer cents',
  match:'independent statement', reversal:'partial refunds', outcome:'withhold totals'
})
class Hold extends Error {
  constructor(code,rule) {super(code); this.rule=rule}
}
function must(valid,code,rule='outcome') {
  if(!valid) throw new Hold(code,rule)
}
function shape(row,fields) {
  must(row!==null && typeof row==='object' && !Array.isArray(row) &&
    isDeepStrictEqual(Object.keys(row).sort(),fields.split(' ').sort()),'BAD_FIELDS')
}
function minor(value,zero=false) {
  must(typeof value==='string' && /^(0|[1-9][0-9]{0,29})$/.test(value) &&
      (zero||value!=='0'),'BAD_MINOR','precision')
  return BigInt(value)
}
function ref(s) {
  return typeof s==='string' && /^[A-Za-z0-9_-]{1,64}$/.test(s)
}
const sign = new Map([['deposit',1n],['withdrawal',-1n],['sale',1n],['refund',-1n],['fee',-1n],['cost',-1n]])
const pending=new Set(['lead','pool','promised','invoice'])
function reconcile(x) {
  shape(x,'currency opening closing journal statement')
  const {currency,opening,closing,journal,statement}=x
  must(['MXN','USD'].includes(currency),'CURRENCY','precision')
  const delta=minor(closing,true)-minor(opening,true)
  must(Array.isArray(journal)&&Array.isArray(statement),'BAD_FEEDS')
  const seen=new Map(), bank=new Map(), cash=new Map(), refunds=new Map()
  let observations=0, retries=0, bankRetries=0, bankDelta=0n
  let totals=Object.fromEntries([...sign.keys()].map(k=>[k,0n]))
  for (const e of journal) {
    shape(e,e?.kind==='refund'?'ref kind minor currency sale':'ref kind minor currency')
    must(ref(e.ref),'BAD_REF','match')
    must(e.currency===currency,'CURRENCY','precision')
    const n=minor(e.minor)
    if(seen.has(e.ref)) {
      must(isDeepStrictEqual(seen.get(e.ref),e),'CONFLICT_JOURNAL','match')
      retries++
      continue
    }
    seen.set(e.ref,e)
    if(pending.has(e.kind)){observations++; continue}
    must(sign.has(e.kind),'UNKNOWN_KIND')
    if(e.kind==='refund') {
      must(ref(e.sale),'REFUND_LINK','reversal')
      refunds.set(e.sale,(refunds.get(e.sale)??0n)+n)
    }
    totals[e.kind]+=n
    cash.set(e.ref,n*sign.get(e.kind))
  }
  for (const [key,amount] of refunds) {
    const sale=seen.get(key)
    must(sale?.kind==='sale','REFUND_LINK','reversal')
    must(amount<=minor(sale.minor),'OVER_REFUND','reversal')
  }
  for (const row of statement) {
    shape(row,'ref direction minor currency')
    must(ref(row.ref),'BAD_REF','match')
    must(row.currency===currency,'CURRENCY','precision')
    must(row.direction==='in'||row.direction==='out','DIRECTION','match')
    const n=minor(row.minor)*(row.direction==='in'?1n:-1n)
    if(bank.has(row.ref)){
      must(bank.get(row.ref)===n,'CONFLICT_STATEMENT','match')
      bankRetries++
      continue
    }
    bank.set(row.ref,n)
    bankDelta+=n
  }
  for(const [id,amount] of cash) {
    must(bank.has(id),'MISSING_ROW','match')
    must(bank.get(id)===amount,'AMOUNT_OR_SIGN','match')
  }
  must(bank.size===cash.size,'EXTRA_ROW','match')
  must(delta===bankDelta,'BALANCE','match')
  const owner=totals.deposit-totals.withdrawal
  const operating=totals.sale-totals.refund-totals.fee-totals.cost
  must(operating===delta-owner,'CROSSFOOT','boundary')
  return {status:'RECONCILED',currency,observations,retries,bankRetries,rows:bank.size,
    byKind:Object.fromEntries(Object.entries(totals).map(([k,v])=>[k,String(v)])),
    changeMinor:String(delta),ownerNetMinor:String(owner),operatingMinor:String(operating)}
}
// This pure calculation knows nothing about the origin of the data or its authenticity.
export function check(x) {
  try {return reconcile(x)}
  catch(e){
    if(e instanceof Hold)return {status:'HOLD',reason:e.message,rule:e.rule}
    throw e
  }
}
// Publish only after the caller has checked the full set of retrieval receipts.
export function gate(input,proofs) {
  const required=Object.keys(queries)
  if(!required.every(k=>proofs?.has(k))) return {status:'HOLD',reason:'MISSING_PROOF'}
  const decision=check(input)
  const keys=decision.status==='HOLD'?[...new Set([decision.rule,'outcome'])]:required
  return {...decision,evidence:keys.map(key=>({rule:key,...proofs.get(key)}))}
}
