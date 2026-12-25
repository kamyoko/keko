import {api} from './browser.js'
import {iosSafe} from './device.js'
import {attachEdits} from './mask-editor.js'
import {letterMask,applyEdits} from './letters.js'
import {dimensions,reduced} from './dimensions.js'
function resize(canvas,w,h){
 if(canvas.width!==w)canvas.width=w
 if(canvas.height!==h)canvas.height=h
 return canvas.getContext('2d',{willReadFrequently:true})
}
export function livePreview($,read){
 const view=$('live'),note=$('liveNote'),movie=$('movie'),image=$('pic')
 const scratch=document.createElement('canvas'),source=document.createElement('canvas')
 let revision=0,request,timeout,raf,decoder,frame,index=0,paused=false,cycle,decoding=false
 function cancel(){
  revision++;request?.abort();clearTimeout(timeout);cancelAnimationFrame(raf)
 }
 function release(){
  clearTimeout(cycle);decoder?.close();decoder=null;frame?.close();frame=null;index=0
 }
 function stop(){
  cancel();release();view.hidden=true;note.textContent=''
  $('player').hidden=true
  image.style.opacity=movie.style.opacity=''
 }
 let cachedKey,cachedMask
 function paintMask(ctx,w,h,s){
  const {mark,sensitivity}=s.markOptions,r=s.rect
  const pixels=ctx.getImageData(0,0,w,h)
  const key=JSON.stringify([w,h,r,mark,sensitivity,movie.currentTime,s.gif?index:0,s.file.name])
  if(key!==cachedKey){
   cachedKey=key
   const x=r?Math.round(r.x*w):0,y=r?Math.round(r.y*h):0
   cachedMask=r?letterMask(pixels.data,w,h,{x,y,a:Math.min(w-x,Math.round(r.w*w)),b:Math.min(h-y,Math.round(r.h*h))},mark,Number(sensitivity)):new Uint8Array(w*h)
  }
  const m=cachedMask.slice()
  applyEdits(m,w,h,s.edits)
  const d=pixels.data
  for(let i=0;i<m.length;i++)if(m[i]){
   d[4*i]=178+.3*d[4*i];d[4*i+1]=38+.3*d[4*i+1];d[4*i+2]=83+.3*d[4*i+2]
  }
  ctx.putImageData(pixels,0,0)
 }
 function draw(s){
  const media=s.video?movie:frame||image
  if(s.video?movie.readyState<2:!image.complete)return false
  if(s.video||s.gif){
   const ratio=Math.min(1,1920/Math.max(s.W,s.H))
   const base=$('leftFrame'),ctx=resize(base,Math.max(1,Math.round(s.W*ratio)),Math.max(1,Math.round(s.H*ratio)))
   ctx.clearRect(0,0,base.width,base.height);ctx.drawImage(media,0,0,base.width,base.height)
  }
  const factor=Math.min(1,900/Math.max(s.W,s.H))
  const w=Math.max(1,Math.round(s.W*factor)),h=Math.max(1,Math.round(s.H*factor))
  const ctx=resize(view,w,h)
  ctx.clearRect(0,0,w,h)
  if(s.clean||!s.model){
   ctx.drawImage(media,0,0,w,h)
   if(s.clean&&s.markOptions.overlay&&s.hasMask&&!playing(s)&&(!s.drag||s.edits))paintMask(ctx,w,h,s)
   else if(s.clean&&s.rect&&s.drag){
    ctx.fillStyle='rgba(200,190,255,.14)'
    ctx.fillRect(s.rect.x*w,s.rect.y*h,s.rect.w*w,s.rect.h*h)
   }
  }else if(s.down){
   const [tw,th]=reduced(s.W,s.H,s.size,s.video)
   const p=s.strength/100,short=Math.min(tw,th)
   const scale=Math.min(1,Math.max(8,Math.min(short/(1+p*2),720*Math.pow(.13,p)))/short)
   const ratio=Math.min(scale,1.2*w/tw)
   const iw=Math.max(1,Math.round(tw*ratio)),ih=Math.max(1,Math.round(th*ratio))
   const work=resize(scratch,iw,ih)
   work.clearRect(0,0,iw,ih)
   work.filter=p&&s.fried?'contrast('+(1+1.4*p)+') saturate('+(1+2.6*p)+') brightness('+(1+.1*p)+')':'none'
   work.drawImage(media,0,0,iw,ih)
   if(p){
    const data=work.getImageData(0,0,iw,ih),d=data.data,step=1+Math.round(20*p)
    let seed=123
    for(let i=0;i<d.length;i+=4){
     seed=(Math.imul(seed,1664525)+1013904223)>>>0
     const noise=s.fried?(seed/4294967296-.5)*36*p:0
     for(let c=i;c<i+3;c++)d[c]=Math.round((d[c]+noise)/step)*step
    }
    work.putImageData(data,0,0)
   }
   ctx.imageSmoothingEnabled=p<=.68
   ctx.drawImage(scratch,0,0,w,h)
   ctx.imageSmoothingEnabled=true
  }else{
   const [tw,th]=dimensions(s.W,s.H,s.size,s.video)
   const mul=Math.min(1,1400/Math.max(tw,th))
   const a=Math.max(1,Math.round(tw*mul)),b=Math.max(1,Math.round(th*mul))
   const work=resize(scratch,a,b)
   work.clearRect(0,0,a,b);work.filter='none'
   work.imageSmoothingQuality='high';work.drawImage(media,0,0,a,b)
   ctx.drawImage(scratch,0,0,w,h)
   if(s.model!=='classic'){
    const data=ctx.getImageData(0,0,w,h),d=data.data,copy=new Uint8ClampedArray(d)
    const amount=({detail:.17,anime:.12,art:.21,fast:.1}[s.model]||0)*Math.min(1,tw/s.W/3)
    const row=w*4
    for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
     const offset=y*row+x*4
     for(let i=offset;i<offset+3;i++)d[i]+=amount*(4*copy[i]-copy[i-4]-copy[i+4]-copy[i-row]-copy[i+row])
    }
    ctx.putImageData(data,0,0)
   }
  }
  view.hidden=false;mediaOpacity(s)
  return true
 }
 function mediaOpacity(s){(s.video?movie:image).style.opacity='0'}
 async function refine(s,ticket){
  if(iosSafe&&!s.down)return
  if(ticket!==revision)return
  const ai=!s.down&&!s.clean&&s.model!=='classic'
  const ratio=Math.min(1,(ai?320:1200)/Math.max(s.W,s.H))
  const w=Math.max(1,Math.round(s.W*ratio)),h=Math.max(1,Math.round(s.H*ratio))
  const ctx=resize(source,w,h)
  ctx.clearRect(0,0,w,h);ctx.drawImage(s.video?movie:frame||image,0,0,w,h)
  const blob=await new Promise(ok=>source.toBlob(ok))
  if(ticket!==revision||!blob)return
  const target=s.down?reduced(s.W,s.H,s.size,s.video):s.clean?[s.W,s.H]:dimensions(s.W,s.H,s.size,s.video)
  const scale=target[0]/s.W
  const pixels=ctx.getImageData(0,0,w,h).data
  let opaque=1
  for(let i=3;i<pixels.length;i+=4)if(pixels[i]!==255){opaque=0;break}
  const q=new URLSearchParams({preview:1,opaque,ratio:scale,type:'photo',model:s.clean?'classic':s.model,scale:s.clean?1:s.down?2:s.k,size:s.size,strength:s.strength,fried:s.fried?1:0,...(s.clean?s.markOptions:{}),...s.rect})
  request=new AbortController()
  note.textContent=s.clean?(s.markOptions.overlay?'Ищем буквы…':'Восстанавливаем фон…'):'Уточняем кадр…'
  const body=attachEdits(q,blob,s.edits)
  const response=await api('/process?'+q,{method:'POST',headers:{'X-Keko':'1'},body,signal:request.signal})
  if(ticket!==revision)return
  if(response.status===503){
   note.textContent='Быстрый просмотр · ожидаем окончания обработки'
   timeout=setTimeout(()=>attempt(s,ticket),1800);return
  }
  if(!response.ok){
   if(s.clean){note.textContent=await response.text();return}
   throw Error('preview')
  }
  const bitmap=await createImageBitmap(await response.blob())
  if(ticket===revision){
   const ctx=resize(view,bitmap.width,bitmap.height)
   ctx.clearRect(0,0,view.width,view.height);ctx.drawImage(bitmap,0,0)
   note.textContent=(ai?'Real-ESRGAN · ':'')+(ratio<1?'Уменьшенный кадр':s.video||s.gif?'Предпросмотр кадра':'Предпросмотр')
  }
  if(ticket===revision&&s.clean){
   if(response.headers.has('X-Keko-Skipped'))note.textContent='Знак не найден. Попробуйте увеличить чувствительность.'
   else if(s.markOptions.overlay)note.textContent='Розовым отмечены участки для восстановления'
  }
  bitmap.close()
 }
 function attempt(s,ticket){
  refine(s,ticket).catch(()=>{if(ticket===revision)note.textContent='Приближённый просмотр'})
 }
 function playing(s){return s.video?!movie.paused:s.gif&&decoder&&!paused}
 function render(){
  const s=read()
  if(!s.active||s.result||!s.W){stop();return}
  $('player').hidden=!s.video&&(!s.gif||!decoder)
  $('seek').hidden=!s.video
  $('play').textContent=playing(s)?'Пауза':'Воспроизвести'
  if(s.video)$('seek').value=movie.currentTime/(movie.duration||1)*1000||0
  if(!draw(s))return
  note.textContent=s.clean&&!s.hasMask?'Обведите знак на кадре':playing(s)?'Быстрый просмотр · пауза для уточнения':'Быстрый просмотр'
  if(s.clean&&s.hasMask)note.textContent=s.busy?'Восстанавливаем фон…':playing(s)?'Остановите кадр для предпросмотра':'Выделенная область'
  if(playing(s)){
   if(s.video)raf=requestAnimationFrame(render)
   return
  }
  if((s.down&&!s.strength&&s.size==='100%')||s.busy||s.drag||s.clean&&!s.hasMask||!s.clean&&!s.model)return
  const ticket=revision
  timeout=setTimeout(()=>attempt(s,ticket),350)
 }
 async function nextFrame(){
  const dec=decoder
  if(!dec||decoding||paused&&frame)return
  decoding=true
  try{
   await dec.tracks.ready
   if(dec!==decoder)return
   const {image:next}=await dec.decode({frameIndex:index})
   if(dec!==decoder){next.close();return}
   frame?.close();frame=next
   index=(index+1)%dec.tracks.selectedTrack.frameCount
   cancel();render()
   if(!paused)cycle=setTimeout(nextFrame,Math.max(24,(next.duration||100000)/1000))
  }catch{if(dec===decoder){release();paused=true;render()}}
  finally{decoding=false}
 }
 function sync(){
  cancel()
  const s=read()
  if(s.clean&&s.drag&&s.gif)paused=true
  if(!s.active||!s.W||s.result){stop();return}
  if(s.gif&&!decoder&&window.ImageDecoder){
   decoder=new ImageDecoder({data:s.file.stream(),type:'image/gif'})
   nextFrame()
  }
  $('compare').hidden=false
  $('after').textContent='Предпросмотр'

  movie.controls=false
  raf=requestAnimationFrame(render)
 }
 $('play').onclick=()=>{
  const s=read()
  if(s.video){if(movie.paused)movie.play().catch(()=>{});else movie.pause()}
  else{paused=!paused;clearTimeout(cycle);if(!paused)nextFrame();sync()}
 }
 $('seek').oninput=()=>{if(Number.isFinite(movie.duration))movie.currentTime=movie.duration*$('seek').value/1000}
 for(const name of ['play','pause','seeked','loadeddata'])movie.addEventListener(name,()=>{if(!read().result)sync()})
 image.addEventListener('load',()=>{if(!read().result)sync()})
 return {stop,sync}
}
