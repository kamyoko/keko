export function sleepingCat(button){
 // Keep the original resting illustration. Animate the matching contours in its 2172 × 724 coordinate system.
 button.innerHTML=`<svg viewBox="0 0 2172 724" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="15" stroke-linecap="round" stroke-linejoin="round">
 <path class="cord"/>
 <g class="head">
 <path d="M732 409 Q715 306 763 209 Q774 185 829 222 Q888 259 940 339 Q1086 288 1232 339 Q1284 259 1343 222 Q1398 185 1409 209 Q1457 306 1440 409 M829 222 Q1086 39 1343 222"/>
 <rect x="662" y="410" width="116" height="175" rx="43"/>
 <rect x="1394" y="410" width="116" height="175" rx="43"/>
 <g class="face"><path class="lids"/><g class="pupils" fill="currentColor" stroke="none">
 <ellipse cx="941" cy="517" rx="21" ry="38"/><ellipse cx="1231" cy="517" rx="21" ry="38"/>
 </g></g></g></svg>`
 const get=name=>button.querySelector('.'+name)
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const smooth=x=>x*x*(3-2*x)
 function draw(t){
  const ramp=(a,b)=>smooth(Math.min(1,Math.max(0,(t-a)/(b-a))))
  const lift=ramp(70,490)+.07*(ramp(280,480)-ramp(480,690))-ramp(2200,2790)
  const look=-ramp(580,820)+2*ramp(1190,1510)-ramp(1910,2160)
  const open=(ramp(190,450)-ramp(2090,2460))*(1-ramp(1000,1060)+ramp(1060,1160))
  const motion=reduced.matches?0:1
  const x=look*22*motion,y=(-96*lift+9*(ramp(0,70)-ramp(70,180)))*motion
  const angle=look*2.2*motion,tilt=angle*Math.PI/180
  get('head').setAttribute('transform',`translate(${x} ${y}) rotate(${angle} 1086 500)`)
  const wire=side=>{
   const dx=side*366,dy=85
   const endX=1086+x+dx*Math.cos(tilt)-dy*Math.sin(tilt)
   const endY=500+y+dy*Math.cos(tilt)+dx*Math.sin(tilt)
   return `M${1086+side*962} 585 H${1086+side*750} C${1086+side*545} 585 ${endX+side*145} ${endY} ${endX} ${endY}`
  }
  get('cord').setAttribute('d',wire(-1)+wire(1))
  get('face').setAttribute('transform',`translate(${look*26} 0)`)
  get('lids').setAttribute('d',[941,1231].map(cx=>`M${cx-67} ${506+37*open} Q${cx} ${593-18*open} ${cx+67} ${506+37*open}`).join(' '))
  get('lids').style.opacity=1-open
  get('pupils').setAttribute('transform',`translate(${look*12} 517) scale(1 ${open}) translate(0 -517)`)
 }
 button.onclick=()=>{
  if(button.getAttribute('aria-disabled')==='true')return
  button.setAttribute('aria-disabled','true')
  const start=performance.now()
  button.classList.add('awake')
  function frame(now){
   const t=Math.max(0,now-start)
   if(t<2800){
    draw(t)
    requestAnimationFrame(frame)
   }else{
    button.classList.remove('awake')
    setTimeout(()=>button.removeAttribute('aria-disabled'),3000)
   }
  }
  frame(start)
 }
}
