// Port of the owner-approved Code Reveal prototype. Only tone and code spacing are refined.
// Only non-sensitive, genuine client-side source excerpts. No user data or autonomous text animation.
type Ring={x:number;y:number;at:number;strength:number};
type Front={y:number;dir:number;at:number};
type Point={x:number;y:number};
type TraceBounds={left:number;top:number;right:number;bottom:number};
const snippets=["box-sizing:border-box;","align-items:center;","justify-content:center;","border-radius:999px;","backdrop-filter:blur(2px);","font-variant-numeric:tabular-nums","background:transparent;","color:var(--ink);","transition:width .2s ease","flex-direction:column;","font-family:inherit;","const canvas=canvasRef.current;","<AppearanceSwitch/>","<BusinessAssistant embedded/>","<Icon name=\"grid\"/>","setMode(next); apply(next);","<option value=\"dark\">Dark</option>","const [expanded,setExpanded]=useState(false);"];
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const smooth=(a:number,b:number,v:number)=>{const q=clamp((v-a)/(b-a),0,1);return q*q*(3-2*q);};
// The dashboard surface shares the approved optics and motion; code compositing is opt-in by route.
export function attachStudioCodeWater(canvas:HTMLCanvasElement,paused:boolean,showCode=true){
 const ctx=canvas.getContext("2d",{alpha:false});if(!ctx)return ()=>{};
 const reduced=matchMedia("(prefers-reduced-motion: reduce)");
 const im=new Image(),tex=document.createElement("canvas"),code=document.createElement("canvas"),revealed=document.createElement("canvas"),mask=document.createElement("canvas");
 const tc=tex.getContext("2d",{alpha:false}),cc=code.getContext("2d"),rc=revealed.getContext("2d"),mc=mask.getContext("2d");
 if(!tc||!cc||!rc||!mc)return ()=>{};
 let pix:ImageData|undefined,raf=0,phase=0,energy=0,last=0,dir=1,lastY=scrollY,gesture=-Infinity,prev:Point|null=null,touch:Point|null=null,frames=0,W=0,H=0,scale=1,pulses:Ring[]=[],scrolls:Front[]=[],lastEmit=-Infinity,ready=false,disposed=false,sequence=0;
 let traces:TraceBounds[]=[];
 const blocked=()=>disposed||paused||reduced.matches||document.hidden;
 function textures(){if(!ready)return;tex.width=W+48;tex.height=H+48;const s=Math.max(tex.width/im.naturalWidth,tex.height/im.naturalHeight)*1.025;tc!.fillStyle="#000";tc!.fillRect(0,0,tex.width,tex.height);tc!.filter="grayscale(1)";tc!.drawImage(im,(tex.width-im.naturalWidth*s)/2,(tex.height-im.naturalHeight*s)/2,im.naturalWidth*s,im.naturalHeight*s);tc!.filter="none";
  // Remove broad photographic lighting, retaining local ripple contrast. Same approved asset.
  const src=tc!.getImageData(0,0,tex.width,tex.height);
  for(let j=0;j<src.data.length;j+=4){const v=Math.round(.2126*src.data[j]+.7152*src.data[j+1]+.0722*src.data[j+2]);src.data[j]=src.data[j+1]=src.data[j+2]=v;}tc!.putImageData(src,0,0);
  const ambient=document.createElement("canvas");ambient.width=tex.width;ambient.height=tex.height;const ac=ambient.getContext("2d",{alpha:false})!;ac.fillStyle="#000";ac.fillRect(0,0,ambient.width,ambient.height);
  if(typeof ac.filter==="string"){ac.filter=`blur(${Math.max(12,tex.width*.035)}px)`;ac.drawImage(tex,0,0);}else{const small=document.createElement("canvas");small.width=Math.max(6,Math.round(tex.width/72));small.height=Math.max(6,Math.round(tex.height/72));small.getContext("2d")!.drawImage(tex,0,0,small.width,small.height);ac.imageSmoothingEnabled=true;ac.imageSmoothingQuality="high";ac.drawImage(small,0,0,ambient.width,ambient.height);}
  const low=ac.getImageData(0,0,tex.width,tex.height).data;for(let j=0;j<src.data.length;j+=4){const v=Math.round(Math.max(0,src.data[j]-.88*low[j])*.42);src.data[j]=src.data[j+1]=src.data[j+2]=v;}tc!.putImageData(src,0,0);
  if(showCode){code.width=revealed.width=W;code.height=revealed.height=H;const font=Math.max(9,Math.min(14,13*scale));cc!.font=`${font}px ui-monospace,SFMono-Regular,Consolas,monospace`;cc!.fillStyle="#bbc3ce";cc!.textBaseline="middle";traces=[];let i=0;const row=67*scale,col=405*scale;for(let y=26*scale;y<H+row;y+=row){for(let x=-((i%3)*42*scale);x<W;x+=col){const text=snippets[(i*3+Math.floor((x+col)/col))%snippets.length],tx=x+8*scale;cc!.fillText(text,tx,y);traces.push({left:Math.floor(tx-2),top:Math.floor(y-font),right:Math.ceil(tx+cc!.measureText(text).width+2),bottom:Math.ceil(y+font)});}i++;}}
  mask.width=Math.max(1,Math.min(320,Math.round(W/3)));mask.height=Math.max(70,Math.round(mask.width*H/W));pix=mc!.createImageData(mask.width,mask.height);
 }
 function resize(){scale=Math.min(1,1000/innerWidth,800/innerHeight);W=canvas.width=Math.max(1,Math.round(innerWidth*scale));H=canvas.height=Math.max(1,Math.round(innerHeight*scale));pulses=[];scrolls=[];textures();draw(performance.now());}
 // Clear intersecting code traces, not the water surface; follow the live question on every reveal.
 function clearQuestionnaireCode(){
  const q=document.querySelector("[data-spatial-question]");if(!q)return;
  const heading=q.querySelector(":scope > h2"),form=q.querySelector(":scope > form"),progress=q.firstElementChild;if(!heading||!form||!progress)return;
  const range=document.createRange();range.selectNodeContents(heading);
  const rects=[range.getBoundingClientRect(),form.getBoundingClientRect(),progress.getBoundingClientRect()].filter(r=>r.width>0&&r.height>0);if(!rects.length)return;
  const surface=canvas.getBoundingClientRect();if(!surface.width||!surface.height)return;
  const sx=W/surface.width,sy=H/surface.height,margin=24;
  const bounds={left:Math.floor((Math.min(...rects.map(r=>r.left))-margin-surface.left)*sx),top:Math.floor((Math.min(...rects.map(r=>r.top))-margin-surface.top)*sy),right:Math.ceil((Math.max(...rects.map(r=>r.right))+margin-surface.left)*sx),bottom:Math.ceil((Math.max(...rects.map(r=>r.bottom))+margin-surface.top)*sy)};
  for(const t of traces)if(t.left<bounds.right&&t.right>bounds.left&&t.top<bounds.bottom&&t.bottom>bounds.top)rc!.clearRect(t.left,t.top,t.right-t.left,t.bottom-t.top);
  rc!.clearRect(bounds.left,bounds.top,bounds.right-bounds.left,bounds.bottom-bounds.top);
 }
 function draw(now:number){if(!ready||!W||!pix||disposed)return;const strength=(1.65+energy*1.5)*scale,band=Math.max(2,Math.round(H/100));for(let y=0;y<H;y+=band){const z=y/H,dx=(Math.sin(z*27+phase)*.64+Math.sin(z*56-phase*.72)*.36)*strength,dy=Math.sin(z*19-phase*.9)*.18*strength,bh=Math.min(band,H-y);ctx!.drawImage(tex,24+dx,24+y+dy,W,bh,0,y,W,bh);}
  let count=0,alphaMax=0;const mw=mask.width,mh=mask.height,data=pix.data;const rings=pulses.map(p=>({...p,age:(now-p.at)/1000})).filter(p=>p.age<1.6),fronts=scrolls.map(p=>({...p,age:(now-p.at)/1000})).filter(p=>p.age<1.6);
  if(showCode&&(rings.length||fronts.length)){let idx=0;for(let j=0;j<mh;j++){const y=j*H/mh;for(let i=0;i<mw;i++){const x=i*W/mw;let a=0;for(const p of rings){const age=p.age,r=12*scale+age*190*scale,dist=Math.hypot(x-p.x,(y-p.y)*1.12),w=(19+age*14)*scale;const edge=Math.exp(-(((dist-r)/w)**2)),wake=Math.exp(-(((dist-r+18*scale)/(w*1.25))**2))*.35;const fade=(1-smooth(.38,1.55,age));a=Math.max(a,(edge+wake)*fade*p.strength);}for(const p of fronts){const age=p.age,cy=p.y+p.dir*age*240*scale+Math.sin(x/W*7+age*2.5)*22*scale,w=(23+age*14)*scale;const v=Math.exp(-(((y-cy)/w)**2))*(1-smooth(.45,1.55,age));a=Math.max(a,v*.94);}const alpha=Math.round(clamp(a,0,1)*235);data[idx++]=255;data[idx++]=255;data[idx++]=255;data[idx++]=alpha;if(alpha>20)count++;alphaMax=Math.max(alphaMax,alpha);}}mc!.putImageData(pix,0,0);
   rc!.globalCompositeOperation="source-over";rc!.clearRect(0,0,W,H);rc!.drawImage(code,0,0);rc!.globalCompositeOperation="destination-in";rc!.drawImage(mask,0,0,W,H);rc!.globalCompositeOperation="source-over";clearQuestionnaireCode();ctx!.drawImage(revealed,0,0);
  }
  canvas.dataset.revealPixels=String(count);canvas.dataset.revealAlpha=String(alphaMax);canvas.dataset.frames=String(++frames);canvas.dataset.phase=String(phase);canvas.dataset.ready="true";canvas.dataset.theme="dark";
 }
 function tick(now:number){raf=0;if(blocked()){last=0;return;}const dt=last?Math.min(80,now-last):16;last=now;energy*=Math.exp(-dt/225);if(energy<.1)energy=0;phase+=dt*(.00085+energy*.00050*dir);pulses=pulses.filter(p=>now-p.at<1600);scrolls=scrolls.filter(p=>now-p.at<1600);draw(now);if(pulses.length||scrolls.length||energy)wake();else last=0;}
 function wake(){if(!raf&&!blocked())raf=requestAnimationFrame(tick);}
 function disturb(delta:number){dir=Math.sign(delta)||1;energy=Math.min(6,Math.max(energy,Math.min(4.5,Math.abs(delta)*.045+.85))+.4);phase+=dir*Math.min(.38,.09+Math.abs(delta)*.0014);wake();}
 function telemetry(now:number){canvas.dataset.inputSequence=String(++sequence);canvas.dataset.inputLatencyMs=(performance.now()-now).toFixed(2);}
 function pointer(x:number,y:number,dx:number,dy:number){if(blocked())return;const now=performance.now(),speed=Math.hypot(dx,dy);if(speed<1)return;disturb(dy||dx);if(now-lastEmit>65){pulses.push({x:x*scale,y:y*scale,at:now,strength:clamp(.55+speed*.016,.65,1)});pulses=pulses.slice(-12);lastEmit=now;}draw(now);telemetry(now);wake();}
 function scrollImpulse(delta:number,y:number){if(blocked()||!Number.isFinite(delta)||!delta)return;const now=performance.now();disturb(delta);scrolls.push({y:clamp(y*scale,0,H),dir:Math.sign(delta),at:now});scrolls=scrolls.slice(-5);draw(now);telemetry(now);wake();}
 function pointerMove(e:PointerEvent){if(e.pointerType==="touch")return;const p=prev;prev={x:e.clientX,y:e.clientY};if(p)pointer(e.clientX,e.clientY,e.clientX-p.x,e.clientY-p.y);}
 function leave(){prev=null;}
 function wheel(e:WheelEvent){gesture=performance.now();scrollImpulse((e.deltaY||e.deltaX)*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1),e.clientY||innerHeight*.5);}
 const offsets=new WeakMap<Element,number>();
 function scroll(e:Event){if(e.target instanceof Element&&e.target!==document.documentElement&&e.target!==document.body){const y=e.target.scrollTop,p=offsets.get(e.target)??0;offsets.set(e.target,y);if(performance.now()-gesture>140)scrollImpulse(y-p,innerHeight*.5);return;}const y=scrollY;if(performance.now()-gesture>140)scrollImpulse(y-lastY,innerHeight*.5);lastY=y;}
 function start(e:TouchEvent){const t=e.touches[0];touch=t?{x:t.clientX,y:t.clientY}:null;}
 function move(e:TouchEvent){const t=e.touches[0];if(t&&touch){gesture=performance.now();pointer(t.clientX,t.clientY,t.clientX-touch.x,t.clientY-touch.y);touch={x:t.clientX,y:t.clientY};}}
 function end(){touch=null;}
 function clear(){cancelAnimationFrame(raf);raf=0;last=0;energy=0;pulses=[];scrolls=[];prev=null;touch=null;}
 function visibility(){clear();if(!document.hidden){draw(performance.now());wake();}}
 canvas.dataset.ready="false";canvas.dataset.studioWater="true";if(showCode)canvas.dataset.codeReveal="true";else delete canvas.dataset.codeReveal;canvas.dataset.revealAlpha="0";canvas.dataset.revealPixels="0";
 im.onload=()=>{if(disposed)return;ready=true;resize();if(!blocked())wake();};im.src="/obsidian-phase7/water-dark.jpg";
 window.addEventListener("pointermove",pointerMove,{passive:true});window.addEventListener("pointerleave",leave,{passive:true});window.addEventListener("wheel",wheel,{passive:true});window.addEventListener("scroll",scroll,{passive:true,capture:true});window.addEventListener("touchstart",start,{passive:true});window.addEventListener("touchmove",move,{passive:true});window.addEventListener("touchend",end,{passive:true});window.addEventListener("touchcancel",end,{passive:true});window.addEventListener("resize",resize,{passive:true});document.addEventListener("visibilitychange",visibility);reduced.addEventListener("change",visibility);
 return ()=>{disposed=true;clear();im.onload=null;window.removeEventListener("pointermove",pointerMove);window.removeEventListener("pointerleave",leave);window.removeEventListener("wheel",wheel);window.removeEventListener("scroll",scroll,true);window.removeEventListener("touchstart",start);window.removeEventListener("touchmove",move);window.removeEventListener("touchend",end);window.removeEventListener("touchcancel",end);window.removeEventListener("resize",resize);document.removeEventListener("visibilitychange",visibility);reduced.removeEventListener("change",visibility);delete canvas.dataset.studioWater;delete canvas.dataset.codeReveal;delete canvas.dataset.revealAlpha;delete canvas.dataset.revealPixels;delete canvas.dataset.phase;canvas.dataset.ready="false";};
}
