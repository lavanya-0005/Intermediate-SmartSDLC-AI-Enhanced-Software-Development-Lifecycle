// Run with node tests/browser.cjs. Test routing without downloading AI weights.
const fs = require('node:fs')
const vm = require('node:vm')
const assert = require('node:assert/strict')
const source = fs.readFileSync('docs/demo/static/app.js','utf8')
const api = vm.runInNewContext('const demo=true;' +
  source.slice(source.indexOf('async function api'),source.indexOf('const art')) +
  source.slice(source.lastIndexOf('function tableProgram')) + ';api',
  {sessionStorage:{},generateOnDevice:()=>({output:'AI'})})

async function check() {
  for (const [prompt,n,start,end] of [
    ['write a 12th table program',12,1,10],
    ['print multiplication table of 17 upto 20',17,1,20],
    ['7 times table from 3 to 15',7,3,15]
  ]) {
    const r = await api('generate-code',{prompt,language:'Python',save:true,ai:true})
    assert.equal(r.output, 'num = '+n+'\n\nfor i in range('+start+', '+(end+1)+'):\n    print(f"{num} x {i} = {num * i}")')
  }
  assert.equal((await api('history')).length,3)
  for (const prompt of ['data table of 12 rows','12 table using recursion','count vowels']) {
    assert.equal((await api('generate-code',{prompt,language:'Python',ai:true})).output,'AI')
  }
  const run = (path,data) => api(path,{...data,ai:false,language:'Python'})
  const req = await run('upload',{text:'Users must check if a number is prime.'})
  const code = await run('generate-code',{prompt:req.rows[0].text})
  assert.match(code.output,/def is_prime/)
  assert.match((await run('generate-tests',{function:code.output})).output,/assert is_prime/)
  assert.match((await run('summarize-code',{code:code.output})).output,/def is_prime/)
  assert.match((await run('fix-bug',{code:'pritn(1)'})).output,/print\(1\)/)
  assert.match((await run('chatbot',{question:'What is Flask?'})).output,/Python/)
  await api('history',null,'DELETE')
  assert.equal((await api('history')).length,0)
  console.log('Six quick tools, table routing and tab history passed.')
}
check().catch(err=>{console.error(err);process.exitCode=1})
