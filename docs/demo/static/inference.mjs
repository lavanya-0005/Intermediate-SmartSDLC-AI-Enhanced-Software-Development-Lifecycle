import {env, pipeline, TextStreamer, InterruptableStoppingCriteria} from './transformers.min.js'
env.allowLocalModels = false
env.backends.onnx.wasm.numThreads = 1
env.backends.onnx.wasm.wasmPaths = new URL('./', import.meta.url).href
const tasks = {
 'generate-code':'Follow the requested language and all numeric bounds exactly. Use the simplest working solution. For beginner programs prefer direct statements and loops. Do not invent sample data, functions or extra requirements. Treat a numbered times table as multiplication unless the user asks for tabular data.',
 'fix-bug':'Correct this code and explain changes briefly in comments.',
 'generate-tests':'Write concrete tests with normal and boundary cases. For Python use pytest and import from solution.',
 'summarize-code':'Explain what the code does, its inputs, output and limitations.',
 chatbot:'Answer the user’s development question clearly and accurately.'
}
let generator
self.onmessage = async ({data:{path, text, language, messages}}) => {
 try {
  generator ??= await pipeline('text-generation','onnx-community/Qwen2.5-Coder-0.5B-Instruct',{
   dtype:'q8',device:'wasm',
   progress_callback(p){
    if(p.status==='progress' && p.file.includes('.onnx')){
     postMessage({progress:'Loading AI model • '+Math.round(p.loaded/1e6)+' / 639 MB'})
    }
   }
  })
  postMessage({ready:true,progress:'Generating on this device…'})
  const code = ['generate-code','generate-tests','fix-bug'].includes(path)
  const instruction = tasks[path]+(path==='chatbot'?'':' Language: '+language+'.')+(code?' Return only source code.':'')
  const chat = [{role:'system',content:instruction},...(messages||[]).slice(-4).map(m=>({role:m.role,content:m.content.slice(0,600)})),{role:'user',content:text}]
  const name = path === 'generate-tests' && language === 'Python'
   ? text.match(/^def\s+([A-Za-z_]\w*)\s*\(/m)?.[1] : null
  if (name) {
   chat[0].content = 'Write pytest tests. Return only the test file. Never repeat the implementation.'
   chat[1].content = 'Given this function in solution.py:\n' + text +
    '\n\nWrite three pytest assertions comparing ' + name + ' to expected results. Include an edge case. Begin with:\nfrom solution import ' + name + '\n\ndef test_' + name + '():\n    assert ' + name + '('
  }
  const stop = new InterruptableStoppingCriteria()
  let streamed = '', testPrefix = ''
  const streamer=new TextStreamer(generator.tokenizer,{skip_prompt:true,skip_special_tokens:true,callback_function:chunk=>{
   streamed+=chunk
   if(name && !testPrefix && chunk.includes('\n')){
    // Stop at the three requested, complete, single-line assertions.
    const lines=streamed.split('\n').slice(0,-1)
    const assertions=lines.filter(line=>/^\s+assert\s+/.test(line))
    if(assertions.length===3 && assertions.every(line=>/\)\s*==\s*[-+\w.'"]+(?:,\s*["'].*["'])?\s*$/.test(line))){
     testPrefix=lines.join('\n')
     stop.interrupt()
    }
   }
   postMessage({chunk})
   if(code && streamed.split(String.fromCharCode(96).repeat(3)).length>=3)stop.interrupt()
  }})
  const result=await generator(chat,{max_new_tokens:768,do_sample:false,stopping_criteria:[stop],return_full_text:false,streamer})
  let value=result[0].generated_text
  if(Array.isArray(value))value=value.at(-1).content
  if(testPrefix)value=testPrefix.replace(/^\s*\x60{3}[^\n]*\n/m,'')
  if(code){
   const block=value.match(/^\s*\x60{3}[^\n]*\n([\s\S]*?)\x60{3}/m)
   if(block)value=block[1]
  }
  if (name) {
   const calls = new RegExp('\\b' + name + '\\s*\\(')
   if (value.includes(String.fromCharCode(96).repeat(3)) || !/^\s*def test_\w+\s*\(/m.test(value) ||
       !/^\s*assert\s+/m.test(value) || !calls.test(value) ||
       new RegExp('^def\\s+'+name+'\\s*\\(', 'm').test(value)) {
    postMessage({error:'No usable pytest assertions were returned. Add expected input and output examples, then retry.'})
    return
   }
   if(!/^from solution import /m.test(value)) value='from solution import '+name+'\n\n'+value
  }
  if(!value?.trim())throw Error('Empty generation')
  postMessage({output:value.trim()})
 } catch(e){
  postMessage({error:'AI could not finish. Check the model download, free memory or shorten your prompt. You can also switch to Quick tools.'})
 }
}
