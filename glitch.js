export function welcomeGlitch(name){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const patterns=[
  [[9,6,-3],[2,1],[7,4,2],[1,0]],
  [[4,2],[11,5,-5],[-2,1,2],[6,3],[0,0]],
  [[8,7,3],[8,2,-4],[0,0],[4,4,-2]],
  [[-3,0,-4],[10,6,4],[3,2],[7,1,-2],[1,1]]
 ]
 let timer,animation,last=-1
 function sync(){
  clearTimeout(timer)
  animation?.cancel()
  if(!document.hidden&&!reduced.matches&&document.body.classList.contains('home')){
   timer=setTimeout(burst,2750+Math.random()*800)
  }
 }
 function burst(){
  const choices=patterns.filter((_,i)=>i!==last)
  const pattern=choices[Math.floor(Math.random()*choices.length)]
  last=patterns.indexOf(pattern)
  const scale=(name.offsetWidth<110?.82:1)*(.9+.2*Math.random())
  const frames=[...pattern,[0,0]].map(([x,y,skew=0])=>({
   transform:'translate('+Math.round(x*scale)+'px,'+Math.round(y*scale)+'px) skewX('+skew+'deg)',
   textShadow:skew?'-3px 0 #00eda29c, 3px 0 #ff477c85':'none',
   easing:'steps(1,end)'
  }))
  animation=name.animate(frames,{duration:175+Math.random()*45})
  animation.onfinish=sync
 }
 reduced.addEventListener('change',sync)
 document.addEventListener('visibilitychange',sync)
 sync()
 return sync
}
