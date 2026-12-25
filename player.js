const clock=t=>Number.isFinite(t)?Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0'):'0:00'
export function player(audio,label){
 audio.controls=false
 audio.hidden=true
 const box=document.createElement('div')
 box.className='transport'
 box.innerHTML=`<button class="toggle"></button><div class="timeline">
 <input type="range" min="0" max="1" value="0" step="0.01"><div><span>0:00</span><span>0:00</span></div></div>
 <div class="volume"><button class="mute"></button><div class="volumePanel"><input class="level" type="range" min="0" max="1" step="0.01" value="1" aria-orientation="vertical"></div></div>`
 audio.after(box)
 const [play,mute]=box.querySelectorAll('button'),[seek,volume]=box.querySelectorAll('input'),[now,end]=box.querySelectorAll('span')
 const icon=(button,name,title)=>{
  button.setAttribute('aria-label',title+' · '+label)
  button.title=title
  button.replaceChildren(lucide.createElement(lucide.icons[name]))
 }
 function sync(){
  seek.disabled=!Number.isFinite(audio.duration)
  seek.max=audio.duration||1
  seek.value=audio.currentTime
  seek.style.setProperty('--pos',100*seek.value/seek.max+'%')
  now.textContent=clock(audio.currentTime)
  end.textContent=clock(audio.duration)
 }
 function playback(){
  icon(play,audio.paused?'Play':'Pause',audio.paused?'Воспроизвести':'Пауза')
  box.parentElement.classList.toggle('playing',!audio.paused)
 }
 function level(){
  volume.value=audio.muted?0:audio.volume
  volume.parentElement.style.setProperty('--pos',100*volume.value+'%')
  icon(mute,+volume.value?'Volume2':'VolumeX','Громкость')
 }
 seek.setAttribute('aria-label','Позиция · '+label)
 volume.setAttribute('aria-label','Громкость · '+label)
 seek.oninput=()=>{audio.currentTime=+seek.value;sync()}
 volume.oninput=()=>{audio.muted=false;audio.volume=+volume.value;level()}
 const wrap=mute.parentElement
 const show=open=>{
  wrap.classList.toggle('open',open)
  mute.setAttribute('aria-expanded',String(open))
 }
 show(false)
 wrap.onpointerenter=e=>{if(e.pointerType==='mouse')show(true)}
 wrap.onpointerleave=e=>{if(e.pointerType==='mouse'&&!volume.matches(':active'))show(false)}
 mute.onclick=e=>{show(!wrap.classList.contains('open')||e.pointerType==='mouse');if(!e.detail)volume.focus()}
 wrap.onkeydown=e=>{if(e.key==='Escape'){show(false);mute.focus()}}
 wrap.onfocusout=e=>{if(!wrap.contains(e.relatedTarget))show(false)}
 volume.onpointerup=e=>{if(e.pointerType==='touch')mute.focus()}
 
 play.onclick=()=>audio.paused?audio.play().catch(()=>{play.title='Не удалось воспроизвести трек'}):audio.pause()
 audio.onvolumechange=level
 audio.onplay=audio.onpause=playback
 audio.ontimeupdate=audio.ondurationchange=audio.onemptied=sync
 sync();level();playback()
}

