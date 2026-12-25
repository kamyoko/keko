import {engineURL,iosSafe} from './device.js'
import {player} from './player.js'
export function setupSound($,closeMenu){
 const panel=$('sound'),status=$('soundStatus'),meter=$('splitProgress'),urls=[]
 let song,job
 if(iosSafe)$('separator').querySelector('[value="mdx"]').checked=true
 player($('sourceAudio'),'Оригинал')
 function busy(active){
  $('track').classList.toggle('processing',active)
  $('trackLabel').textContent=active?'В обработке':'Оригинал'
  $('separator').disabled=active
 }
 function url(blob){const value=URL.createObjectURL(blob);urls.push(value);return value}
 function stop(){
  job?.terminate()
  job=null;busy(false)
  meter.hidden=$('stopSong').hidden=true
  $('splitSong').hidden=false
  status.textContent=''
 }
 function reset(){
  stop()
  for(const src of urls.splice(0))URL.revokeObjectURL(src)
  $('sourceAudio').removeAttribute('src')
  $('sourceAudio').load()
  $('outputs').querySelectorAll('audio').forEach(a=>a.pause())
  $('outputs').replaceChildren()
  $('track').hidden=true
  $('pickSong').hidden=false
  song=null
 }
 $('stems').onclick=()=>{
  panel.hidden=false
  document.body.classList.add('soundMode')
  $('stems').classList.add('selected')
  $('crumb').textContent='Разделение вокала'
  closeMenu()
 }
 for(const id of ['up','erase','shrink','fresh'])$(id).addEventListener('click',()=>{
  if(!panel.hidden){
   $('crumb').textContent=document.querySelector('aside .selected:not(#stems)').getAttribute('aria-label')
   closeMenu()
  }
  panel.hidden=true
  document.body.classList.remove('soundMode')
  $('stems').classList.remove('selected')
  panel.querySelectorAll('audio').forEach(a=>a.pause())
  if(id==='fresh')reset()
 },true)
 for(const id of ['help','guides'])$(id).addEventListener('click',()=>{
  const guide=$('audioGuide')
  guide.open=!panel.hidden
  if(guide.open)guide.closest('dialog').scrollTop=0
 })
 panel.addEventListener('play',e=>panel.querySelectorAll('audio').forEach(a=>{if(a!==e.target)a.pause()}),true)
 function select(f){
  if(!f)return
  if(!/\.(mp3|wav)$/i.test(f.name)||f.size>100000000||!f.size){
   status.textContent='Выберите MP3 или WAV до 100 МБ.'
   return
  }
  reset()
  song=f
  $('songName').textContent=f.name
  $('sourceAudio').src=url(f)
  $('track').hidden=false
  $('pickSong').hidden=true
 }
 $('pickSong').onclick=$('resetSong').onclick=()=>$('song').click()
 $('song').onchange=e=>{select(e.target.files[0]);e.target.value=''}
 document.addEventListener('drop',e=>{
  if(panel.hidden)return
  e.preventDefault();e.stopImmediatePropagation()
  select(e.dataTransfer.files[0])
 },true)
 $('separator').onchange=()=>{
  if(song)select(song)
 }
 $('stopSong').onclick=stop
 $('splitSong').onclick=async()=>{
  busy(true)
  const worker=job=new Worker(engineURL('./'+$('separator').querySelector(':checked').value+'.js'),{type:'module'})
  $('splitSong').hidden=true
  meter.hidden=$('stopSong').hidden=false
  meter.removeAttribute('value')
  status.textContent='Читаем трек…'
  function fail(message){
   if(job!==worker)return
   stop()
   status.textContent=message
  }
  worker.onerror=e=>console.error(e.message,e.filename,e.lineno)||fail('Не удалось запустить модель. Попробуйте обновить браузер.')
  worker.onmessage=({data})=>{
   if(job!==worker)return
   if(data.error)return fail('Не удалось разделить трек. Проверьте подключение и свободную память.')
   if(!data.files){
    if(data.value==null)meter.removeAttribute('value')
    else meter.value=data.value
    status.textContent=data.label+(data.value==null?'…':' · '+Math.round(data.value*100)+'%')
    return
   }
   stop()
   $('splitSong').hidden=true
   data.files.forEach((blob,i)=>{
    const card=document.createElement('article'),title=i?'Вокал':'Минус'
    card.innerHTML='<div class="row"><strong>'+title+'</strong><a>Скачать WAV</a></div><audio controls></audio>'
    const link=card.querySelector('a')
    link.download=song.name.replace(/\.[^.]+$/,'')+' — '+title+'.wav'
    link.href=card.querySelector('audio').src=url(blob)
    $('outputs').append(card);player(card.querySelector('audio'),title)
   })
  }
  try{
   const audio=await new OfflineAudioContext(2,1,44100).decodeAudioData(await song.arrayBuffer())
   if(job!==worker)return
   if(audio.duration>600)return fail('Выберите трек до 10 минут.')
   const left=audio.getChannelData(0)
   const channels=[left,audio.numberOfChannels>1?audio.getChannelData(1):left.slice()]
   try{worker.postMessage(channels,channels.map(c=>c.buffer))}catch{worker.postMessage(channels)}
  }catch{fail('Не удалось прочитать файл. Выберите другой MP3 или WAV.')}
 }
}



