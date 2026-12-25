export function letterMask(data,w,h,rect,style='white',sensitivity=50,channels=4){
 const {x,y,a,b}=rect
 const n=w*h,gray=new Float32Array(n),mask=new Uint8Array(n)
 if(style==='area'){
  for(let j=y;j<y+b;j++)mask.fill(255,j*w+x,j*w+x+a)
  return mask
 }
 const invert=style==='black'
 for(let i=0;i<n;i++){
  const p=i*channels
  const l=.34*data[p]+.44*data[p+1]+.22*data[p+2]
  gray[i]=invert?l:255-l
 }
 const radius=Math.min(80,Math.max(4,Math.ceil(Math.min(a,b)*.24)))
 const dirs=[]
 for(let t=0;t<8;t++){
  const dx=Math.cos(t*Math.PI/8),dy=Math.sin(t*Math.PI/8)
  const steps=[]
  for(let r=2;r<=radius;r+=Math.max(1,Math.floor(r*.24)))steps.push([Math.round(r*dx),Math.round(r*dy)])
  dirs.push(steps)
 }
 const extent=Math.max(2,Math.round(radius*.2))
 const threshold=.32+(50-sensitivity)*.0035
 for(let j=y;j<y+b;j++)for(let i=x;i<x+a;i++){
  const p=j*w+i,l=gray[p]
  let votes=0,best=0
  for(const steps of dirs){
   let score=0
   for(const [u,v] of steps){
    if(i-Math.abs(u)<0||i+Math.abs(u)>=w||j-v<0||j+v>=h)break
    const d=u+v*w
    const low=Math.min(gray[p-d],gray[p+d])
    if(low-l<10)continue
    const high=Math.max(gray[p-d],gray[p+d])
    const diff=(low-l)/(low+10)
    if(diff>score&&high-low<.72*low+25)score=diff
   }
   if(score>threshold)votes++
   if(score>best)best=score
  }
  if(votes>=2||best>threshold+.15)mask[p]=1
 }
 const dense=new Uint8Array(n)
 for(let j=y;j<y+b;j++)for(let i=x;i<x+a;i++){
  const p=j*w+i
  if(!mask[p])continue
  let count=0
  for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)if(i+u>=0&&i+u<w)count+=mask[p+u+v*w]||0
  if(count>=4)dense[p]=1
 }
 mask.fill(0)
 const r=Math.max(2,Math.round(extent*.65))
 for(let j=y;j<y+b;j++)for(let i=x;i<x+a;i++){
  if(!dense[j*w+i])continue
  for(let v=Math.max(y,j-r);v<=Math.min(y+b-1,j+r);v++)mask.fill(255,v*w+Math.max(x,i-r),v*w+Math.min(x+a,i+r+1))
 }
 return mask
}
// Values in the edit plane: 0 keeps automatic detection, 1 adds, 2 protects.
export function applyEdits(mask,w,h,edits,left=0,top=0,width=1,height=1){
 if(!edits)return
 const {data,cols,rows}=edits
 for(let y=0;y<h;y++){
  const row=Math.min(rows-1,Math.floor((top+(y+.5)*height/h)*rows))*cols
  for(let x=0;x<w;x++){
   const code=data[row+Math.min(cols-1,Math.floor((left+(x+.5)*width/w)*cols))]
   if(code)mask[y*w+x]=code===1?255:0
  }
 }
}
