import {engineURL} from './device.js'
const worker=new Worker(engineURL('./worker.js'),{type:'module'})
const jobs=new Map(),progress=new Map()
let serial=0,broken=false
worker.onerror=()=>{
 broken=true
 for(const item of jobs.values())item.resolve(new Response('Не удалось запустить обработку. Обновите браузер.',{status:500}))
 jobs.clear()
}
worker.onmessage=({data:m})=>{
 if(m.device){const badge=document.querySelector('#device');if(badge)badge.textContent=m.device;return}
 const job=jobs.get(m.id)
 if(!job)return
 if(m.progress){progress.set(job.key,m.progress);return}
 jobs.delete(m.id);progress.delete(job.key)
 job.resolve(new Response(m.error||m.body,{status:m.error?422:200,headers:m.headers}))
}
export function api(url,options={}){
 const u=new URL(url,location.href),key=u.searchParams.get('id')
 if(u.pathname==='/state')return Promise.resolve(Response.json({installed:!broken,progress:progress.get(key)}))
 if(broken)return Promise.reject(Error('Браузерный движок недоступен.'))
 const id=++serial,signal=options.signal
 return new Promise((resolve,reject)=>{
  const stop=()=>{jobs.delete(id);progress.delete(key);worker.postMessage({cancel:id});reject(new DOMException('Отменено','AbortError'))}
  if(signal?.aborted)return stop()
  signal?.addEventListener('abort',stop,{once:true})
  jobs.set(id,{key,resolve:r=>{signal?.removeEventListener('abort',stop);resolve(r)}})
  worker.postMessage({id,action:u.pathname,params:Object.fromEntries(u.searchParams),body:options.body})
 })
}
