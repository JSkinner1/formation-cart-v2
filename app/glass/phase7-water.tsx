"use client";
import {useEffect,useRef,useState} from "react";
import {usePathname} from "next/navigation";
import {attachStudioCodeWater} from "./studio-code-water";
export default function Phase7Water(){
 const canvasRef=useRef<HTMLCanvasElement>(null);
 const [paused,setPaused]=useState(false);
 const pathname=usePathname(),[studioMode,setStudioMode]=useState<"formation"|"studio"|"intake">("formation");
 const studioRoute=pathname==="/website-studio"||pathname==="/admin/website-studio";
 // Never carry the intake-only code layer into the staff or Formation environment.
 const studioDark=studioRoute&&studioMode!=="formation";
 const codeMode=studioDark&&pathname==="/website-studio"&&studioMode==="intake";
 useEffect(()=>{
  if(!studioRoute){setStudioMode("formation");return;}
  const root=document.documentElement,media=matchMedia("(prefers-color-scheme: dark)");
  const sync=()=>{
   const dark=root.dataset.appearance==="dark"||(!root.dataset.appearance&&media.matches);
   setStudioMode(!dark?"formation":pathname==="/website-studio"&&!!document.querySelector('[data-studio-code-water="true"]')?"intake":"studio");
  };
  const observer=new MutationObserver(sync);observer.observe(root,{attributes:true,attributeFilter:["data-appearance"]});observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["data-studio-code-water"]});media.addEventListener("change",sync);sync();return()=>{observer.disconnect();media.removeEventListener("change",sync);};
 },[pathname,studioRoute]);
 useEffect(()=>{
 const canvas=canvasRef.current;if(!canvas)return;
 if(studioDark)return attachStudioCodeWater(canvas,paused,codeMode);
 const ctx=canvas.getContext("2d",{alpha:false});if(!ctx)return;
 const root=document.documentElement,media=matchMedia("(prefers-color-scheme: dark)"),reduced=matchMedia("(prefers-reduced-motion: reduce)");
 const images={dark:new Image(),light:new Image()};const textures:Partial<Record<"dark"|"light",HTMLCanvasElement>>={};
 let frame=0,energy=0,last=0,lastPaint=0,phase=0,dir=1,lastY=scrollY,touch:number|null=null,gestureAt=-Infinity,pending:false|{at:number;seq:number}=false,disposed=false,sequence=0,paintCount=0;
 const theme=():"dark"|"light"=>root.dataset.appearance==="light"?"light":root.dataset.appearance==="dark"?"dark":media.matches?"dark":"light";
 const disabled=()=>disposed||paused||reduced.matches||document.hidden;
 function stop(){if(frame)cancelAnimationFrame(frame);frame=0;energy=0;last=0;lastPaint=0;pending=false;canvas!.dataset.ready="false";}
 function resize(){const f=Math.min(1,1000/innerWidth,800/innerHeight);canvas!.width=Math.max(1,Math.round(innerWidth*f));canvas!.height=Math.max(1,Math.round(innerHeight*f));delete textures.dark;delete textures.light;lastPaint=0;wake();}
 function texture(t:"dark"|"light"){const im=images[t];if(!im.complete||!im.naturalWidth)return null;if(textures[t])return textures[t]!;const tex=document.createElement("canvas"),w=canvas!.width,h=canvas!.height;tex.width=w+24;tex.height=h+24;const g=tex.getContext("2d");if(!g)return null;const scale=Math.max(tex.width/im.naturalWidth,tex.height/im.naturalHeight)*1.025;g.drawImage(im,(tex.width-im.naturalWidth*scale)/2,(tex.height-im.naturalHeight*scale)/2,im.naturalWidth*scale,im.naturalHeight*scale);textures[t]=tex;return tex;}
 function draw(){const t=theme(),tex=texture(t);if(!tex){canvas!.dataset.ready="false";return false;}const w=canvas!.width,h=canvas!.height,scale=w/innerWidth,strength=(1.65+energy*1.5)*scale,band=Math.max(2,Math.round(h/100));for(let y=0;y<h;y+=band){const z=y/h,dx=(Math.sin(z*27+phase)*.64+Math.sin(z*56-phase*.72)*.36)*strength,dy=Math.sin(z*19-phase*.9)*.18*strength,bh=Math.min(band,h-y);ctx!.drawImage(tex,12+dx,12+y+dy,w,bh,0,y,w,bh);}canvas!.dataset.ready="true";canvas!.dataset.theme=t;canvas!.dataset.frames=String(++paintCount);return true;}
 function tick(now:number){frame=0;if(disabled()){stop();return;}const elapsed=last?Math.min(80,Math.max(0,now-last)):16;last=now;if(!pending){energy*=Math.exp(-elapsed/225);if(energy<.1)energy=0;}phase+=elapsed*(.00085+energy*.00050*dir);if(pending||!lastPaint||now-lastPaint>=(energy>0?15:75)){if(draw()){lastPaint=now;if(pending){canvas!.dataset.inputSequence=String(pending.seq);canvas!.dataset.inputLatencyMs=(performance.now()-pending.at).toFixed(2);}pending=false;}}frame=requestAnimationFrame(tick);}
 function wake(){if(disabled()){stop();return;}if(!frame)frame=requestAnimationFrame(tick);}
 function impulse(delta:number){if(disabled()||!Number.isFinite(delta)||!delta)return;dir=Math.sign(delta);const a=Math.min(4.5,Math.abs(delta)*.045+.85);energy=Math.min(6,Math.max(energy,a)+Math.min(.6,a*.15));phase+=dir*Math.min(.38,.09+Math.abs(delta)*.0014);pending={at:pending?pending.at:performance.now(),seq:++sequence};wake();}
 function wheel(e:WheelEvent){gestureAt=performance.now();impulse((e.deltaY||e.deltaX)*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1));}
 const nestedOffsets=new WeakMap<Element,number>();
 function scroll(e:Event){if(e.target instanceof Element&&e.target!==document.documentElement&&e.target!==document.body){const y=e.target.scrollTop,prev=nestedOffsets.get(e.target)??0;nestedOffsets.set(e.target,y);if(performance.now()-gestureAt>120)impulse(y-prev);return;}const y=scrollY,delta=y-lastY;lastY=y;if(performance.now()-gestureAt>120)impulse(delta); }
 function start(e:TouchEvent){touch=e.touches[0]?.clientY??null;}
 function move(e:TouchEvent){const y=e.touches[0]?.clientY;if(touch!==null&&y!==undefined){gestureAt=performance.now();impulse(touch-y);}touch=y??null;}
 function end(){touch=null;}
 function refresh(){canvas!.dataset.ready="false";lastPaint=0;wake();}
 function visibility(){stop();wake();}
 const observer=new MutationObserver(refresh);observer.observe(root,{attributes:true,attributeFilter:["data-appearance"]});
 for(const t of ["dark","light"] as const){images[t].onload=()=>{if(theme()===t)refresh();};images[t].onerror=()=>{if(theme()===t)canvas!.dataset.ready="false";};images[t].src="/obsidian-phase7/water-"+t+".jpg";}
 window.addEventListener("wheel",wheel,{passive:true});window.addEventListener("scroll",scroll,{passive:true,capture:true});window.addEventListener("touchstart",start,{passive:true});window.addEventListener("touchmove",move,{passive:true});window.addEventListener("touchend",end,{passive:true});window.addEventListener("touchcancel",end,{passive:true});window.addEventListener("resize",resize,{passive:true});media.addEventListener("change",refresh);reduced.addEventListener("change",visibility);document.addEventListener("visibilitychange",visibility);resize();
 return()=>{disposed=true;stop();observer.disconnect();for(const t of ["dark","light"] as const){images[t].onload=null;images[t].onerror=null;}window.removeEventListener("wheel",wheel);window.removeEventListener("scroll",scroll,true);window.removeEventListener("touchstart",start);window.removeEventListener("touchmove",move);window.removeEventListener("touchend",end);window.removeEventListener("touchcancel",end);window.removeEventListener("resize",resize);media.removeEventListener("change",refresh);reduced.removeEventListener("change",visibility);document.removeEventListener("visibilitychange",visibility);};
 },[paused,studioDark,codeMode,pathname]);
 return <><div className="phase7-water" data-studio-water={studioDark?"true":undefined} data-code-reveal={codeMode?"true":undefined} aria-hidden="true"><canvas ref={canvasRef}/></div><button className="phase7-motion" type="button" aria-pressed={paused} onClick={()=>setPaused(v=>!v)}>{paused?"Resume water motion":"Pause water motion"}</button></>;
}
