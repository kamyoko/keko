export function comparison($,state){
 const stage=$('stage'),divider=$('divider'),layer=$('sourceLayer'),movie=$('movie'),left=$('leftMovie')
 let zoom=1,x=0,y=0,portion=50,choice='split',drag,lastSrc
 const clamp=(n,min,max)=>Math.min(max,Math.max(min,n))
 function transform(){
  x=clamp(x,1-zoom,0);y=clamp(y,1-zoom,0)
  stage.style.setProperty('--view','translate('+100*x+'%,'+100*y+'%) scale('+zoom+')')
  $('zoom').textContent=Math.round(zoom*100)+'%'
  stage.classList.toggle('magnified',zoom>1)
 }
 function show(mode){
  choice=mode
  const {clean,rect,result}=state()
  const enabled=!clean||rect||result
  const split=mode==='split'&&enabled
  const cut=mode==='before'?100:split?portion:0
  stage.style.setProperty('--cut',cut+'%')
  divider.hidden=!split
  $('split').disabled=!enabled
  $('split').classList.toggle('selected',!!split)
  $('before').classList.toggle('selected',mode==='before')
  $('after').classList.toggle('selected',!split&&mode!=='before')
  layer.hidden=cut===0
  divider.setAttribute('aria-valuenow',Math.round(portion))
  if(clean)$('mask').hidden=!!result&&mode!=='before'
 }
 function sync(){
  const {src,video,result,gif}=state()
  if(!src)return
  if(lastSrc!==src){
   lastSrc=src;zoom=1;x=y=0;portion=50;choice='split'
   if(!video)$('leftImage').src=src
   transform()
  }
  $('leftImage').hidden=video||gif&&!result
  $('leftFrame').hidden=!!result||!video&&!gif
  left.hidden=!video||!result
  if(video&&result){
   if(left.src!==src)left.src=src
   movie.controls=false
   $('player').hidden=false;$('seek').hidden=false
   $('play').textContent=movie.paused?'Воспроизвести':'Пауза'
  }else if(!left.paused)left.pause()
  show(choice)
 }
 function follow(){
  if(!state().result||!state().video)return
  if(left.readyState&&Math.abs(movie.currentTime-left.currentTime)>.075)left.currentTime=movie.currentTime
  if(movie.paused)left.pause()
  else if(left.paused)left.play().catch(()=>{})
  $('play').textContent=movie.paused?'Воспроизвести':'Пауза'
  $('seek').value=movie.currentTime/(movie.duration||1)*1000||0
 }
 for(const e of ['timeupdate','seeked','play','pause','ended'])movie.addEventListener(e,follow)
 left.onloadedmetadata=follow
 function resetZoom(){zoom=1;x=y=0;transform()}
 $('zoom').onclick=resetZoom
 stage.ondblclick=e=>{if(!divider.contains(e.target))resetZoom()}
 stage.addEventListener('wheel',e=>{
  e.preventDefault()
  const r=stage.getBoundingClientRect(),u=(e.clientX-r.left)/r.width,v=(e.clientY-r.top)/r.height
  const next=clamp(zoom*Math.exp(-e.deltaY*(e.deltaMode ? .04 : .002)),1,16)
  x=u-(u-x)*next/zoom;y=v-(v-y)*next/zoom;zoom=next
  transform()
 },{passive:false})
 function slide(e){
  const r=stage.getBoundingClientRect()
  portion=clamp((e.clientX-r.left)/r.width*100,1,99)
  show('split')
 }
 stage.addEventListener('pointerdown',e=>{
  const handle=divider.contains(e.target)
  if(!handle&&!$('mask').hidden&&!e.shiftKey&&e.button!==1)return
  if(!handle&&zoom===1&&divider.hidden)return
  if(e.button>1)return
  e.preventDefault();e.stopPropagation()
  stage.setPointerCapture(e.pointerId)
  drag={id:e.pointerId,slide:handle||zoom===1,x,y,u:e.clientX,v:e.clientY}
  if(drag.slide)slide(e)
  else stage.classList.add('panning')
 },true)
 stage.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return
  if(drag.slide)return slide(e)
  x=drag.x+(e.clientX-drag.u)/stage.clientWidth
  y=drag.y+(e.clientY-drag.v)/stage.clientHeight
  transform()
 }
 stage.onlostpointercapture=()=>{drag=null;stage.classList.remove('panning')}
 divider.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
  e.preventDefault()
  portion=e.key==='Home'?1:e.key==='End'?99:clamp(portion+(e.key==='ArrowLeft'?-2:2),1,99)
  show('split')
 }
 for(const id of ['before','split','after'])$(id).onclick=()=>show(id)
 return {sync,show}
}
