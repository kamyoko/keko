export function dimensions(w,h,choice,video){
 const long=Math.max(w,h),short=Math.min(w,h)
 const ratio=choice==='2x'?2:choice==='4x'?4:Math.min(Number(choice)*16/9/long,Number(choice)/short)
 const round=n=>video?2*Math.round(n/2):Math.round(n)
 return [round(w*ratio),round(h*ratio)]
}
export function quality(w,h){
 const s=Math.min(w,h),l=Math.max(w,h)
 return [[4320,'8K'],[2160,'4K UHD'],[1440,'2K QHD'],[1080,'Full HD'],[720,'HD']].find(([n])=>s>=n&&l>=Math.floor(n*16/9))?.[1]||s+'p'
}
export function reduced(w,h,size,video){
 const ratio=size.endsWith('%')?parseInt(size)/100:Math.min(1,Number(size)/Math.min(w,h))
 const round=n=>video?Math.max(2,2*Math.round(n/2)):Math.max(1,Math.round(n))
 return [round(w*ratio),round(h*ratio)]
}
