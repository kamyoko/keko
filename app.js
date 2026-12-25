import {api} from './browser.js'
import {iosSafe} from './device.js'
import {maskEditor,attachEdits} from './mask-editor.js'
import {comparison} from './compare.js'
import {livePreview} from './live.js'
import {track,archive} from './tasks.js'
import {dimensions,quality,reduced} from './dimensions.js'
lucide.createIcons()
const $=id=>document.getElementById(id)
const mobile=()=>innerWidth<=760
const sidebar=$('sidebar')
function loadSetting(key){
 try{return localStorage.getItem('keko.'+key)}catch{return null}
}
function saveSetting(key,value){
 try{localStorage.setItem('keko.'+key,value)}catch{}
}
const panelKey=()=>mobile()?'panel.mobile':'panel.desktop'
function restoreSidebar(){
 if(document.body.classList.contains('home'))return setSidebar(false,false,false)
 const saved=loadSetting(panelKey())
 setSidebar(saved===null?!mobile():saved==='open',false,false)
}
function setSidebar(pinned,hover=false,save=true){
 if(save&&!hover)saveSetting(panelKey(),pinned?'open':'closed')
 document.body.classList.toggle('closed',!pinned)
 sidebar.classList.toggle('peek',!pinned&&hover)
 $('menu').setAttribute('aria-expanded',String(pinned||hover))
 const label=pinned||hover?'Свернуть меню':'Раскрыть меню'
 $('menu').title=label
 $('menu').setAttribute('aria-label',label)
}
restoreSidebar()
$('menu').onclick=()=>setSidebar($('menu').getAttribute('aria-expanded')!=='true')
sidebar.onpointerenter=e=>{
 if(e.pointerType==='mouse'&&document.body.classList.contains('closed'))setSidebar(false,true)
}
sidebar.addEventListener('click',e=>{
 if(sidebar.classList.contains('peek')&&e.target.closest('button:not(#menu)'))setSidebar(false)
})
sidebar.onpointerleave=()=>{if(sidebar.classList.contains('peek'))setSidebar(false)}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('guide').open)setSidebar(false)})
matchMedia('(max-width:760px)').onchange=restoreSidebar
$('theme').onclick=()=>saveSetting('theme',document.body.classList.toggle('light')?'light':'dark')
$('help').onclick=()=>$('guide').showModal()
$('guides').onclick=$('help').onclick
$('archive').onclick=async()=>{
 const entries=[...items].map(x=>x.entry).filter(Boolean)
 if(!entries.length)return
 const report=text=>$('archiveInfo').textContent=text
 $('archive').disabled=true
 try{await archive(entries,report);report('')}
 catch(e){console.error(e);report('Не удалось собрать ZIP. Скачайте результаты отдельно.')}
 finally{$('archive').disabled=false}
}
document.addEventListener('click',e=>{
 if(e.target.closest('aside,button,a,input,select,label,dialog,#stage,#tabs,#player,[role="slider"]'))return
 setSidebar(false)
})
const template=document.querySelector('section')
template.remove()
const items=new Set()
let active,queue=Promise.resolve()
const labels={auto:'Автоматически',art:'Рисунки и аниме',detail:'Фотографии',fast:'Быстрое увеличение',anime:'Анимация',classic:'Без улучшения деталей'}
const models=api('/state').then(r=>r.json()).catch(()=>({installed:false}))
function refresh(){
 $('bar').hidden=items.size===1&&!active?.file
 const count=[...items].filter(x=>x.entry).length
 $('archive').hidden=!count
 $('archive').textContent='Скачать ZIP · '+count
 $('all').hidden=items.size<2
 $('all').disabled=![...items].some(x=>x.ready())||[...items].some(x=>x.pending())
}
function activate(item){
 if(active===item){refresh();return}
 active?.root.querySelector('video').pause()
 active?.live.stop()
 active?.root.remove()
 active=item
 saveSetting("tool",item.down?"shrink":item.clean?"erase":"up")
 document.querySelector('main').append(item.root)
 item.live.sync();item.compare.sync()
 for(const x of items)x.tab.parentElement.classList.toggle('selected',x===item)
 item.tab.parentElement.scrollIntoView({block:'nearest',inline:'nearest'})
 $('up').classList.toggle('selected',!item.clean&&!item.down)
 $('shrink').classList.toggle('selected',item.down)
 $('erase').classList.toggle('selected',item.clean)
 $('crumb').textContent=item.down?'Шакализатор':item.clean?'Удаление знаков':'Апскейл'
 refresh()
}
function emptyProject(){
 const next=[...items].find(x=>!x.file)||create()
 if(active&&next!==active)next.mode(active.down?'shrink':active.clean,false)
 return next
}
function add(files){
 let first
 for(const file of [...files]){
  if(!/\.(png|jpe?g|webp|gif)$/i.test(file.name)||file.size>524288000){alert('Проверьте размер и формат файла '+file.name);continue}
  const item=emptyProject()
  item.open(file)
  first??=item
 }
 if(first)activate(first)
}
$('batch').onchange=e=>{add(e.target.files);e.target.value=''}
$('add').onclick=()=>$('batch').click()
$('fresh').onclick=()=>{activate(emptyProject());if(mobile())setSidebar(false)}
$('all').onclick=()=>{for(const item of items)if(item.ready())item.run()}
$('shrink').onclick=()=>active.mode('shrink')
$('up').onclick=()=>active.mode(false)
$('erase').onclick=()=>active.mode(true)
document.addEventListener('keydown',e=>{
 if(!active?.clean||$('guide').open||!(e.ctrlKey||e.metaKey))return
 const key=e.code
 if(key==='KeyZ'||key==='KeyY'){
  e.preventDefault();active.editor.history(key==='KeyY'||e.shiftKey)
 }
})
document.ondragover=e=>e.preventDefault()
document.ondrop=e=>{e.preventDefault();active.root.querySelector('#drop').classList.remove('over');add(e.dataTransfer.files)}
function create(){
 const root=template.cloneNode(true),tab=document.createElement('button')
 const $=id=>root.querySelector('#'+id)||document.getElementById(id)
 let file,src,result,video,gif,W,H,controller,clean=false,down=false,k=2,detected='',running=false,loading=false
 let entry,tracker
 const markOptions=()=>({mark:$('mark').value,sensitivity:$('sensitivity').value,overlay:$('overlay').checked?1:0})
 const editor=maskEditor($,()=>({W,H}),(drag)=>{
  if(drag)update()
  else{if(video&&!$('movie').paused)$('movie').pause();reset()}
  compare.show('after')
 })
 const compare=comparison($,()=>({src,video,gif,result,clean,rect:editor.selected}))
 const live=livePreview($,()=>({
  active:root.isConnected,markOptions:markOptions(),file,W,H,video,gif,result,clean,down,rect:editor.rect,hasMask:clean&&editor.selected,edits:clean?editor.edits():null,drag:editor.dragging,busy:!!controller,k,
  size:down?$('smallSize').value:$('preset').value||k+'x',
  model:down?'shrink':$('model').value==='auto'?detected:$('model').value,
  strength:down&&$('look').value!=='plain'?Number($('strength').value):0,
  fried:$('look').value==='fried'
 }))
 const item={editor,compare,live,get entry(){return entry},root,tab,get file(){return file},get clean(){return clean},get down(){return down},open:openFile,mode,
 ready:()=>!result&&!controller&&!$('run').disabled,pending:()=>!!file&&(!W||!down&&!clean&&($('model').value==='auto'&&loading||$('model').options.length===1)),
 run:()=>$('run').click()}
 const group=document.createElement('div'),close=document.createElement('button')
 group.className='file-group';tab.className='file-tab';close.className='close-tab'
 close.innerHTML='<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>'
 group.append(tab,close)
 items.add(item);$('tabs').append(group);tab.onclick=()=>activate(item)
function update(){
 tab.textContent=(result?'✓ ':controller?(running?'▶ ':'◷ '):$('status').textContent?'! ':'')+(file?.name||'Новый файл')
 tab.title=tab.textContent
 close.title='Закрыть '+(file?.name||'вкладку')
 close.setAttribute('aria-label',close.title)
 const size=$('preset').value||k+'x'
 const target=down?reduced(W,H,$('smallSize').value,video):dimensions(W,H,size,video)
 $('sense').hidden=$('mark').value==='area'
 $('senseValue').textContent=$('sensitivity').value+'%'
 $('clearMark').disabled=!editor.selected&&$('undoMask').disabled
 $('markHelp').textContent=$('mark').value==='area'?'Восстановится вся рамка. Обведите логотип как можно точнее.':'Кисть добавляет участки, ластик защищает их. Снимите «Показать маску», чтобы увидеть восстановленный фон.'
 const plain=$('look').value==='plain'
 $('amount').hidden=plain
 $('power').textContent=$('strength').value+'%'
 for(const opt of $('smallSize').options)opt.disabled=!opt.value.endsWith('%')&&(!W||Number(opt.value)>=Math.min(W,H))
 $('summary').textContent=W&&down?W+' × '+H+' → '+target.join(' × ')+' · '+(video?'MP4':gif?'GIF':plain?'PNG':'JPEG · без прозрачности'):''

 for(const opt of $('preset').options){
  if(!opt.value)continue
  const [a,b]=dimensions(W,H,opt.value,video)
  opt.disabled=!W||a<W||b<H||a===W&&b===H||Math.max(a/W,b/H)>4.01
 }
 $('dims').textContent=W&&!clean?quality(W,H)+' · '+W+' × '+H+' → '+target.join(' × ')+' пикс.':''
 $('preset').classList.toggle('chosen',!!$('preset').value)
 $('run').disabled=(down&&plain&&target[0]>=W&&target[1]>=H)||(!down&&!clean&&(!$('model').value||$('model').value==='auto'&&!detected))||!W||clean&&!editor.selected
 $('run').textContent=controller?'Отменить':clean?'Удалить знак':(down?(plain?'Уменьшить':'Зашакалить'):'Увеличить')+(W?' до '+target.join(' × '):'')
 $('two').classList.toggle('active',size==='2x')
 $('four').classList.toggle('active',size==='4x');refresh();live.sync();compare.sync()
}
function reset(){
 tracker?.stop();tracker=null;entry=null;$('meter').hidden=true
 controller?.abort();controller=null
 if(result&&video&&file)$('movie').src=src
 if(result&&!video&&file)$('pic').src=src
 $('compare').hidden=true
 $('mask').hidden=!clean
 URL.revokeObjectURL(result);result=null;$('download').hidden=true
 $('status').textContent=''
 update()
}
function clearFile(){
 $('movie').pause()
 URL.revokeObjectURL(src)
 $('preset').value=''
 editor.clear();file=null;W=H=0;detected='';loading=false;$('detect').textContent=''
 $('picker').value='';$('loaded').hidden=true;$('drop').hidden=false
 $('box').hidden=true;reset()
}
function mode(value,selected=true){
 if(value===(down?'shrink':clean))return
 down=value==='shrink';clean=value===true
 $('reduction').hidden=!down
 if(!down&&!clean&&W&&!detected&&!loading){
  loading=true
  const el=$(video?'movie':'pic')
  if(result){el[video?'onloadeddata':'onload']=()=>{el.onload=el.onloadeddata=null;detect(el)}}
  else detect(el)
 }
 if(selected)$('shrink').classList.toggle('selected',down)
 if(selected){$('up').classList.toggle('selected',!clean&&!down);$('erase').classList.toggle('selected',clean)}
 $('heading').textContent=down?'Шакализатор':clean?'Удалить водяной знак':'Увеличить разрешение'
 if(selected)$('crumb').textContent=down?'Шакализатор':clean?'Удаление знаков':'Апскейл'
 $('subtitle').textContent=down?'Уменьшите разрешение или сделайте мем из старого чата.':clean?'Выберите фото или GIF с неподвижным знаком.':'Выберите фото или GIF и задайте масштаб.'
 $('options').hidden=clean||down;$('hint').hidden=$('mask').hidden=!clean
 $('movie').pause();$('movie').controls=!clean
 if(selected){
  saveSetting('tool',down?'shrink':clean?'erase':'up')
  if(mobile())setSidebar(false)
 }
 reset()
}
close.onclick=()=>{
 const order=[...items],i=order.indexOf(item)
 clearFile();items.delete(item);group.remove()
 if(active===item){
  const next=order[i+1]||order[i-1]
  activate(next?.file?next:emptyProject())
 }
 else refresh()
}
async function detect(el){
 if(iosSafe&&$('model').value!=='auto'){
  loading=false
  update()
  return
 }
 const current=file
 try{
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=224
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='white';ctx.fillRect(0,0,224,224);ctx.drawImage(el,0,0,224,224)
 $('detect').textContent='Определяем тип изображения…'
  const r=await api('/classify',{method:'POST',headers:{'X-Keko':'1'},body:ctx.getImageData(0,0,224,224).data})
  if(!r.ok)throw Error()
  const kind=await r.text()
  if(current!==file)return
  detected=kind==='photo'?(video||gif?'fast':'detail'):kind==='anime'&&(video||gif)?'anime':'art'
  $('detect').textContent='Авто · '+({photo:'фото',drawing:'рисунок',anime:'аниме'})[kind]+' → '+labels[detected]
 }catch{
  if(current!==file)return
  detected=video||gif?'fast':'detail'
  $('detect').textContent='Тип не определён. Авто использует '+labels[detected]
 }
 loading=false;update()
}
for(const id of ['strength','look','smallSize'])$(id).oninput=reset
$('model').onchange=()=>{
 reset()
 if(iosSafe&&$('model').value==='auto'&&W&&!detected&&!loading){
  loading=true
  detect($('pic'))
 }
}
$('preset').onchange=reset
$('two').onclick=()=>{$('preset').value='';k=2;reset()};$('four').onclick=()=>{$('preset').value='';k=4;reset()}
models.then(({installed})=>{
 if(!installed)throw Error('offline')
 $('model').options.length=0
 for(const [key,label] of Object.entries(labels))$('model').add(new Option(label,key))
 if(iosSafe)$('model').value='fast'
 update()
}).catch(()=>{
 $('model').options.length=0
 $('model').add(new Option('ИИ недоступен',''))
 $('model').add(new Option('Без улучшения деталей','classic'))
 update()
})
function showResult(){
 live.stop();$('after').textContent='Результат'
 $('pic').onload=null
 $(video?'movie':'pic').src=result
 compare.show('split');compare.sync()
}
$('drop').onclick=()=>$('picker').click()
$('picker').onchange=e=>add(e.target.files)
$('drop').ondragover=e=>{e.preventDefault();$('drop').classList.add('over')}
$('drop').ondragleave=()=>$('drop').classList.remove('over')
function openFile(f){
 file=f;video=false;gif=/\.gif$/i.test(f.name)
 loading=true;update()
 const el=$(video?'movie':'pic')
 $('movie').hidden=!video;$('pic').hidden=video
 el.onerror=()=>{if(file===f){loading=false;clearFile();$('status').textContent='Браузер не смог открыть файл.'}}
 el[video?'onloadeddata':'onload']=()=>{
  if(file!==f)return
  el.onload=el.onloadeddata=null;if(down||clean)loading=false;else detect(el)
  W=el.videoWidth||el.naturalWidth;H=el.videoHeight||el.naturalHeight
  $('stage').style.setProperty('--media-width','min(100%, '+(42*W/H)+'vh, '+Math.max(W,360)+'px)')
  $('filename').textContent=f.name
  $('drop').hidden=true;$('loaded').hidden=false;update()
 }
 el.src=src=URL.createObjectURL(f)
}
for(const id of ['sensitivity','overlay','mark'])$(id).oninput=()=>{
 reset();compare.show('after')
}
$('run').onclick=async()=>{
 if(controller)return reset()
 reset()
 const task=controller=new AbortController()
 running=false;update()
 const id=Math.random().toString(36).slice(2),model=down?'shrink':$('model').value==='auto'?detected:$('model').value
 const job=tracker=track({model:clean?'delogo':model,W,H,video:video?$('movie'):null,gif,file,paint(percent,eta){
  if(controller!==task)return
  $('meter').hidden=false;$('meter').value=percent
  const summary=percent+'% · '+eta
  tab.textContent=summary+' · '+file.name
  tab.title=file.name+' · '+summary
  $('status').textContent=(running?'Обработка':'В очереди')+' · '+percent+'% · до завершения '+eta+'…'
 }})
 queue=queue.then(async()=>{
 if(task!==controller)return
 running=true;job.start(id)
 const strength=down&&$('look').value!=='plain'?Number($('strength').value):0
 const q=new URLSearchParams({id,model,strength,fried:$('look').value==='fried'?1:0,size:down?$('smallSize').value:$('preset').value||k+'x',scale:clean?1:down?2:k,...(clean?markOptions():{}),type:gif?'gif':video?'video':'photo',...(clean?editor.rect:null)})
 try{
  const body=attachEdits(q,file,clean?editor.edits():null)
  let r
  for(let tries=0;tries<6;tries++){
   r=await api('/process?'+q,{method:'POST',headers:{'X-Keko':'1'},body,signal:task.signal})
   if(r.status!==503||tries===5)break
   await new Promise(resolve=>setTimeout(resolve,300))
  }
  if(!r.ok)throw Error(await r.text())
  if(r.headers.get('X-Keko-Model')!==(clean?'delogo':model))throw Error('Не удалось подтвердить режим обработки. Обновите страницу.')
  const skipped=Number(r.headers.get('X-Keko-Skipped'))
  const blob=await r.blob()
  if(controller!==task)return
  const link=$('download')
  link.href=result=URL.createObjectURL(blob)
  link.download=file.name.replace(/\.[^.]+$/,'')+(down?'-'+$('look').value+'-'+$('smallSize').value+(strength?'-'+strength:''):clean?'-clean':'-'+model+'-'+($('preset').value||k+'x'))+(gif?'.gif':video?'.mp4':strength?'.jpg':'.png')
  $('compare').hidden=false;$('mask').hidden=true;showResult()
  const label=down?$('look').selectedOptions[0].text:clean?'Удаление знака':Array.from($('model').options).find(o=>o.value===model).text
  entry={name:link.download,blob};$('meter').value=100
  link.hidden=false;$('status').textContent='100% · '+label+' · '+(blob.size/1048576).toFixed(2)+' МБ'+(skipped?' · Кадров без маски: '+skipped:'')
 }catch(e){if(controller===task)$('status').textContent=e.message}
 finally{job.stop();if(controller===task){tracker=null;controller=null;if(!entry)$('meter').hidden=true;update()}}
 }).catch(console.error)
}
update()

return item
}
import {welcomeGlitch} from './glitch.js'
const syncGlitch=welcomeGlitch(document.querySelector('.welcomeName'))
function showHome(){
 document.querySelectorAll('main audio,main video').forEach(media=>media.pause())
 document.body.classList.add('home')
 syncGlitch()
 setSidebar(false,false,false)
 window.scrollTo(0,0)
 $('menu').focus({preventScroll:true})
}
document.querySelectorAll('button.wordmark').forEach(logo=>logo.onclick=showHome)
function enterWorkspace(){
 if(!document.body.classList.contains('home'))return
 document.body.classList.remove('home')
 syncGlitch()
 if(mobile())setSidebar(false)
}
sidebar.addEventListener('click',e=>{
 if(e.target.closest('#up,#shrink,#erase,#stems,#fresh'))enterWorkspace()
},true)
document.addEventListener('drop',e=>{
 if(!document.body.classList.contains('home')||!e.dataTransfer.files.length)return
 if(/\.(mp3|wav)$/i.test(e.dataTransfer.files[0].name))$('stems').click()
 else $('up').click()
},true)
const initial=create()
initial.mode(false,false)
activate(initial)

import {setupSound} from './sound.js'
setupSound($,()=>{if(mobile())setSidebar(false)})

import {sleepingCat} from './cat.js'
sleepingCat(document.querySelector('.welcomeCat'))
