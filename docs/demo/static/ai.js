let engine, job, loaded=false, accepted=false
function resetAI(message){
 engine?.terminate()
 engine=null
 loaded=false
 if(job)job.fail(new Error(message))
}
function generateOnDevice(path,data,report){
 if(job)throw Error('A request is running. Wait or select Stop.')
 if(!accepted){
  accepted=confirm('Run Qwen2.5 Coder on this device? The first use downloads about 675 MB from Hugging Face and this site. Use Wi-Fi and a device with enough free memory. Your prompt stays in this browser. Cancel to skip.')
  if(!accepted)throw Error('Download cancelled. Select Quick tools for built-in examples.')
 }
 const text=data.prompt||data.function||data.code||data.question
 if(!engine)engine=new Worker('static/inference.mjs',{type:'module'})
 report(loaded?'Preparing…':'Starting AI • Initial download may take a few minutes.')
 return new Promise((resolve,reject)=>{
  let partial='', timeout
  const stop=document.createElement('button')
  stop.textContent='Stop generation'
  stop.onclick=()=>resetAI('Generation stopped.')
  const target=path==='chatbot'?document.querySelector('#thread'):document.querySelector('#run').parentElement
  target.append(stop)
  function cleanup(){clearTimeout(timeout);job=null;stop.remove()}
  job={fail(e){cleanup();reject(e)}}
  function arm(){clearTimeout(timeout);timeout=setTimeout(()=>resetAI('AI timed out. Check your connection or try a smaller prompt.'),240000)}
  arm()
  engine.onerror=e=>{e.preventDefault();resetAI('AI runtime unavailable. Try a recent desktop browser or Quick tools.')}
  engine.onmessage=({data:m})=>{
   arm()
   if(m.error)return resetAI(m.error)
   if(m.ready)loaded=true
   if(m.progress)report(m.progress)
   if(m.chunk){partial+=m.chunk;report(partial)}
   if(!m.output)return
   const r={output:m.output,mode:'Qwen 0.5B',note:'AI draft • Check for errors or incomplete code before use. Nothing was executed.',tool:path,id:Date.now(),created:new Date().toISOString().slice(0,19).replace('T',' ')}
   if(data.save){
    try{sessionStorage.runs=JSON.stringify([r,...JSON.parse(sessionStorage.runs||'[]')].slice(0,40))}
    catch{r.note+=' History storage full.'}
   }
   cleanup();resolve(r)
  }
  engine.postMessage({path,text,language:data.language,messages:data.messages})
 })
}
