export const iosSafe=/iPhone|iPad|iPod/i.test(navigator.userAgent) ||
 (/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1)
export function engineURL(file){
 const url=new URL(file,import.meta.url)
 if(iosSafe)url.pathname=url.pathname.replace(/\.js$/,'.cpu.js')
 return url
}
