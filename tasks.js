import {api} from './browser.js'
const pending=new Set()
function time(s){
 const m=Math.ceil(s/60)
 if(s<60)return Math.max(1,Math.ceil(s))+' с'
 return m<60?m+' мин':Math.floor(m/60)+' ч '+m%60+' мин'
}
function repaint(){
 let wait=0
 for(const job of pending){
  wait+=job.left
  job.paint(job.percent,'≈ '+time(wait))
 }
}
export function track({model,W,H,video,gif,file,paint}){
 const rate={art:6,detail:21,fast:3,anime:1.2,classic:.09,delogo:1.6,shrink:.08}[model]
 const cost=Math.max(.025,W*H/1e6*rate)
 const frames=video&&Number.isFinite(video.duration)?Math.max(1,video.duration*30):gif?24:1
 const job={paint,percent:0,left:.8+cost*frames}
 pending.add(job);repaint()
 if(gif&&window.ImageDecoder){
  ;(async()=>{
   const decoder=new ImageDecoder({data:file.stream(),type:'image/gif'})
   try{
    await decoder.tracks.ready
    if(!job.started)job.left=.8+cost*(decoder.tracks.selectedTrack.frameCount||frames)
   }finally{decoder.close()}
  })().then(repaint).catch(()=>{})
 }
 let timer
 return {
  start(id){
   job.started=true
   const start=performance.now(),initial=job.left
   let best=0
   job.percent=1;repaint()
   async function poll(){
    if(!pending.has(job))return
    const {progress:p}=await api('/state?id='+id).then(r=>r.json()).catch(()=>({}))
    if(!pending.has(job))return
    const elapsed=(performance.now()-start)/1000
    if(p?.total>0&&Number.isFinite(p.count))best=Math.max(best,Math.min(1,p.count/p.total))
    const expected=p?.total>0 && rate>1 ? .8+cost*p.total : initial
    if(best>0){
     job.percent=Math.max(job.percent,Math.round(3+94*best))
     job.left=Math.max(1,elapsed*(1-best)/best+.5)
    }else{
     job.percent=Math.max(job.percent,p?3:1)
     job.left=Math.max(1,expected-elapsed)
    }
    repaint()
    timer=setTimeout(poll,400)
   }
   poll()
  },
  stop(){clearTimeout(timer);pending.delete(job);repaint()}
 }
}

export async function archive(entries,report){
 await import('./zip.js')
 const {ZipWriter,BlobWriter,BlobReader}=window.zip
 const writer=new ZipWriter(new BlobWriter('application/zip'),{level:0,useWebWorkers:false})
 const used=new Set()
 for(const [i,{name,blob}] of entries.entries()){
  const base=name.replace(/[\\/:*?"<>|\x00-\x1f]/g,'_')
  let unique=base,n=2
  while(used.has(unique.toLowerCase()))unique=base.replace(/(\.[^.]+)$/, ' ('+(n++)+')$1')
  used.add(unique.toLowerCase())
  report('Собираем ZIP · '+(i+1)+' из '+entries.length)
  await writer.add(unique,new BlobReader(blob))
 }
 const a=document.createElement('a')
 a.href=URL.createObjectURL(await writer.close())
 a.download='keko-'+new Date().toISOString().slice(0,10)+'.zip'
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}

