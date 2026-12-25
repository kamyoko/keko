export function maskEditor($,state,notify){
 const surface=$('mask'),cursor=$('tip'),canvas=document.createElement('canvas')
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 let tool='frame',actions=[],future=[],rect=null,stroke,origin,pointer,plane
 const point=e=>{
  const r=surface.getBoundingClientRect()
  const clamp=x=>Math.min(1,Math.max(0,x))
  return [clamp((e.clientX-r.left)/r.width),clamp((e.clientY-r.top)/r.height)]
 }
 function buttons(){
  $('undoMask').disabled=!actions.length
  $('redoMask').disabled=!future.length
  $('clearMark').disabled=!actions.length
  $('brushRow').hidden=tool==='frame'
  $('brushSizeValue').textContent=$('brushSize').value+' px'
  for(const id of ['frame','brush','rubber']){
   $(id).classList.toggle('selected',tool===id)
   $(id).setAttribute('aria-pressed',String(tool===id))
  }
  surface.classList.toggle('painting',tool!=='frame')
  cursor.hidden=true
 }
 function box(){
  $('box').hidden=!rect
  if(rect)for(const [name,v] of Object.entries({left:rect.x,top:rect.y,width:rect.w,height:rect.h}))$('box').style[name]=v*100+'%'
 }
 function draw(action,from=0){
  const {W,H}=state()
  const ratio=Math.min(1,2048/Math.max(W,H))
  const w=Math.max(1,Math.round(W*ratio)),h=Math.max(1,Math.round(H*ratio))
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  ctx.strokeStyle=action.tool==='brush'?'red':'lime'
  ctx.lineWidth=Math.max(1.5,action.size*ratio)
  ctx.lineCap=ctx.lineJoin='round'
  ctx.beginPath()
  const points=action.points
  ctx.moveTo(points[from][0]*w,points[from][1]*h)
  if(from===0)ctx.lineTo(points[0][0]*w+.01,points[0][1]*h)
  for(let i=from+1;i<points.length;i++)ctx.lineTo(points[i][0]*w,points[i][1]*h)
  ctx.stroke()
  if(!plane||from===0){plane=null;return}
  const [u,v]=points[from],[a,b]=points.at(-1),pad=ctx.lineWidth+2
  const x=Math.max(0,Math.floor(Math.min(u,a)*w-pad)),y=Math.max(0,Math.floor(Math.min(v,b)*h-pad))
  const width=Math.min(w,Math.ceil(Math.max(u,a)*w+pad))-x
  const height=Math.min(h,Math.ceil(Math.max(v,b)*h+pad))-y
  const pixels=ctx.getImageData(x,y,width,height).data
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
   const p=(j*width+i)*4
   plane.data[(j+y)*w+i+x]=pixels[p+3]<90?0:pixels[p]>pixels[p+1]?1:2
  }
 }
 function edits(){
  if(plane)return plane
  if(!stroke&&!actions.slice(actions.findLastIndex(a=>a.tool==='clear')+1).some(a=>a.points))return null
  const cols=canvas.width,rows=canvas.height
  const pixels=ctx.getImageData(0,0,cols,rows).data,data=new Uint8Array(cols*rows)
  for(let i=0;i<data.length;i++)if(pixels[i*4+3]>=90)data[i]=pixels[i*4]>pixels[i*4+1]?1:2
  return plane={cols,rows,data}
 }
 function replay(){
  rect=null;plane=null;stroke=origin=null
  ctx.clearRect(0,0,canvas.width,canvas.height)
  for(const action of actions){
   if(action.tool==='clear'){rect=null;ctx.clearRect(0,0,canvas.width,canvas.height)}
   else if(action.tool==='frame')rect=action.rect
   else draw(action)
  }
  box();buttons();notify()
 }
 function commit(action){
  actions.push(action);future=[];buttons()
 }
 function history(redo){
  if(stroke||origin)return
  const from=redo?future:actions
  if(from.length){(redo?actions:future).push(from.pop());replay()}
 }
 function tip(e){
  if(tool==='frame')return
  const [u,v]=point(e)
  cursor.hidden=false
  cursor.style.left=u*100+'%';cursor.style.top=v*100+'%'
  cursor.style.width=Number($('brushSize').value)/state().W*100+'%'
  cursor.style.background=tool==='brush'?'#ff477c55':'#ffffff44'
 }
 for(const id of ['frame','brush','rubber'])$(id).onclick=()=>{
  tool=id;buttons()
  if(tool!=='frame')$('overlay').checked=true
  notify()
 }
 $('brushSize').oninput=buttons
 $('undoMask').onclick=()=>history(false)
 $('redoMask').onclick=()=>history(true)
 $('clearMark').onclick=()=>{commit({tool:'clear'});replay()}
 surface.onpointerdown=e=>{
  if(e.button!==0||e.shiftKey||!e.isPrimary||!state().W)return
  pointer=e.pointerId;surface.setPointerCapture(pointer)
  if(tool==='frame'){origin=point(e);rect=null;box()}
  else{
   $('overlay').checked=true
   stroke={tool,size:Number($('brushSize').value),points:[point(e)]}
   draw(stroke);tip(e)
  }
  notify()
 }
 surface.onpointermove=e=>{
  tip(e)
  if(e.pointerId!==pointer)return
  if(stroke){
   const next=point(e),prev=stroke.points.at(-1)
   if(next[0]===prev[0]&&next[1]===prev[1])return
   stroke.points.push(next);draw(stroke,stroke.points.length-2);notify(true)
  }else if(origin){
   const [u,v]=point(e),[a,b]=origin
   rect={x:Math.min(u,a),y:Math.min(v,b),w:Math.abs(u-a),h:Math.abs(v-b)}
   if(rect.w*state().W<3||rect.h*state().H<3)rect=null
   box();notify(true)
  }
 }
 surface.onpointerleave=()=>cursor.hidden=true
 surface.onpointerup=surface.onlostpointercapture=surface.onpointercancel=e=>{
  if(e.pointerId!==pointer)return
  pointer=null
  if(stroke)commit(stroke)
  else if(rect)commit({tool:'frame',rect})
  else return replay()
  stroke=origin=null;notify()
 }
 buttons()
 return {edits,history,get rect(){return rect},get dragging(){return !!(stroke||origin)},
  get selected(){return !!rect||stroke?.tool==='brush'||!!edits()?.data.includes(1)},
  clear(){actions=[];future=[];rect=plane=origin=stroke=null;canvas.width=1;box();buttons()}}
}
export function attachEdits(q,file,plane){
 if(!plane)return file
 q.set('cols',plane.cols);q.set('rows',plane.rows)
 return new Blob([plane.data,file])
}
