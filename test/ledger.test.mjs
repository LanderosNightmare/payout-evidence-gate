import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {check,gate,queries} from '../check.mjs'

const fixture=(name='paid')=>JSON.parse(readFileSync(new URL('../fixtures/'+name+'.json',import.meta.url)))
function blocked(x,reason) {
  const r=check(x)
  assert.equal(r.status,'HOLD')
  assert.equal(r.reason,reason)
  assert.ok(!('operatingMinor' in r))
  assert.equal(Object.hasOwn(queries,r.rule),true)
}

test('Contributions, pools and promises yield a supported zero',()=>{
  const r=check(fixture('only-funding'))
  assert.equal(r.operatingMinor,'0')
  assert.equal(r.observations,2)
  assert.equal(r.ownerNetMinor,'6300')
})
test('Cash after two partial refunds, a fee, cost and owner withdrawal',()=>{
  const r=check(fixture())
  assert.equal(r.operatingMinor,'26725')
  assert.equal(r.ownerNetMinor,'3000')
  assert.equal(r.changeMinor,'29725')
  assert.equal(r.rows,7)
  assert.equal(r.retries,1)
  assert.equal(r.bankRetries,1)
  assert.equal(r.observations,1)
})
test('A zero balance difference hides two missing rows',()=>blocked(fixture('offset'),'MISSING_ROW'))
test('A real loss is allowed',()=>{
  const f=fixture('only-funding')
  f.opening='8000'
  f.closing='1700'
  f.journal[0].kind='cost'
  f.statement[0].direction='out'
  assert.equal(check(f).operatingMinor,'-6300')
})
test('Two legitimate sales may have the same amount',()=>{
  const f=fixture('only-funding')
  f.journal[0].kind='sale'
  f.journal.push({...f.journal[0],ref:'D2'})
  f.statement.push({...f.statement[0],ref:'D2'})
  f.closing='12600'
  assert.equal(check(f).operatingMinor,'12600')
})
test('Large amounts preserve the last cent beyond IEEE-754',()=>{
  const f=fixture('only-funding')
  f.journal[0].kind='sale'
  f.closing=f.journal[0].minor=f.statement[0].minor='9007199254740993'
  assert.equal(check(f).operatingMinor,'9007199254740993')
})
test('Reordering either feed preserves the result for 200 seeded permutations',()=>{
  let state=4321
  const random=()=> (state=(Math.imul(state,1664525)+1013904223)>>>0)/2**32
  const x=fixture(),expected=check(x)
  for(let run=0;run<200;run++){
    for(const arr of [x.statement,x.journal]){
      for(let j=arr.length-1;j>0;j--){
        const k=Math.floor(random()*(j+1))
        ;[arr[j],arr[k]]=[arr[k],arr[j]]
      }
    }
    assert.deepEqual(check(x),expected)
  }
})
for(const [name,edit,code] of [
  ['Extra line',f=>f.statement.push({...f.statement[0],ref:'EXTRA'}),'EXTRA_ROW'],
  ['Mixed currency on cash',f=>f.statement[3].currency='USD','CURRENCY'],
  ['Mixed currency on promise',f=>f.journal[0].currency='USD','CURRENCY'],
  ['Different sign',f=>f.statement[1].direction='out','AMOUNT_OR_SIGN'],
  ['Different cents',f=>f.statement[1].minor='32001','AMOUNT_OR_SIGN'],
  ['Counterparty reversal',f=>f.journal[1].sale='I1','REFUND_LINK'],
  ['Refund over original sale',f=>f.journal[1].minor='31001','OVER_REFUND'],
  ['Wrong closing balance',f=>f.closing='32226','BALANCE'],
  ['Conflicting bank retry',f=>f.statement[6].minor='876','CONFLICT_STATEMENT'],
  ['Conflicting journal retry',f=>f.journal[5].kind='deposit','CONFLICT_JOURNAL'],
  ['Unknown key',f=>f.journal[0].isPaid=true,'BAD_FIELDS'],
  ['Bad type',f=>f.journal[0].kind='profit','UNKNOWN_KIND'],
  ['Invalid row',f=>f.journal.push(null),'BAD_FIELDS'],
  ['Invalid direction',f=>f.statement[3].direction='credit','DIRECTION'],
  ['Missing reference',f=>f.statement[3].ref='','BAD_REF']
])test(name,()=>{const f=fixture();edit(f);blocked(f,code)})
test('Amounts must be canonical string minor units',()=>{
  for(const v of ['00','002','1.25','5x','-1','0','+7','1e9','9'.repeat(31),null,5,false,{}]){
    const f=fixture()
    f.journal[0].minor=v
    blocked(f,'BAD_MINOR')
  }
})
test('A missing rule blocks a positive headline without leaking inputs',()=>{
  const proofs=new Map(Object.keys(queries).map(k=>[k,{}]))
  for(const key of proofs.keys()){
    const incomplete=new Map(proofs)
    incomplete.delete(key)
    assert.deepEqual(gate(fixture(),incomplete),{status:'HOLD',reason:'MISSING_PROOF'})
  }
})
test('Limit demonstration: two valid cash classes may fit one statement',()=>{
  const x=fixture('only-funding')
  assert.equal(check(x).operatingMinor,'0')
  x.journal[0].kind='sale'
  assert.equal(check(x).operatingMinor,'6300')
})
