import {useId} from "react";
import type {businessProgress} from "@/lib/business-progress";

// Layered vector glass tower, modeled after the approved emerald-and-gold concept.
// Each of the six floors is independently lit by its actual milestone.
export default function GlassTower({progress}:{progress:ReturnType<typeof businessProgress>}){
 const prefix=useId().replace(/:/g,"");
 const id=(s:string)=>prefix+"-"+s;
 const url=(s:string)=>"url(#"+id(s)+")";
 const done=progress.completed===6&&progress.stage==="FORMATION_COMPLETE";
 const flecks=[[51,78,22],[88,39,-20],[139,20,40],[205,37,-15],[276,26,30],[324,60,-32],[351,100,25],[35,145,-20],[351,180,15],[64,225,28],[334,250,-15],[110,55,35],[291,83,-40],[30,94,12],[355,45,30]];
 return <svg viewBox="0 0 390 440" className={"ff-building-svg ff-glass-tower"+(done?" ff-tower-complete":"")} role="img" aria-label={progress.completed+" of six milestones complete"}>
  <defs>
   <linearGradient id={id("glass")} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#eaf2ec"/><stop offset=".55" stopColor="#a6b8af"/><stop offset="1" stopColor="#dce5df"/></linearGradient>
   <linearGradient id={id("lit")} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#d7ffd4"/><stop offset=".27" stopColor="#87f5a7"/><stop offset=".73" stopColor="#25b86b"/><stop offset="1" stopColor="#056538"/></linearGradient>
   <linearGradient id={id("gold")} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff3b5"/><stop offset=".3" stopColor="#eac35e"/><stop offset=".65" stopColor="#a77420"/><stop offset="1" stopColor="#f8d979"/></linearGradient>
   <linearGradient id={id("frame")}><stop stopColor="#183c34"/><stop offset="1" stopColor="#31594a"/></linearGradient>
   <radialGradient id={id("halo")}><stop stopColor="#f7d775" stopOpacity=".62"/><stop offset="1" stopColor="#f7d775" stopOpacity="0"/></radialGradient>
   <radialGradient id={id("windowhalo")}><stop stopColor="#b7ffbc" stopOpacity=".6"/><stop offset="1" stopColor="#b7ffbc" stopOpacity="0"/></radialGradient>
   <filter id={id("glow")} x="-35%" y="-45%" width="170%" height="190%"><feGaussianBlur stdDeviation="3"/></filter>
  </defs>
  {done&&<ellipse cx="196" cy="187" rx="186" ry="185" fill={url("halo")} className="ff-tower-halo"/>}
  <ellipse cx="196" cy="407" rx="163" ry="16" fill="#233e32" opacity=".13"/>
  <path d="M28 396L98 365H306L363 396 289 416H104Z" fill="#d4d9cd" stroke="#aab8aa"/>
  <path d="M38 399H350M86 410H310M119 376L83 408M185 376L172 415M249 376L274 415M304 378L330 402" stroke="#b3bfb0" strokeWidth=".8" fill="none"/>
  <path d="M95 115L139 88 318 117V375L273 402 95 375Z" fill={url("frame")} stroke="#23463a" strokeWidth="2"/>
  {progress.milestones.map((m,i)=>{const y=344-i*46;const complete=m.state==="complete";const pending=m.state==="pending";const active=!complete&&!pending;return <g key={i} className={"ff-tower-floor ff-tower-"+m.state}>
   <path d={`M95 ${y}L273 ${y+26}L318 ${y}V${y+42}L273 ${y+68}L95 ${y+42}Z`} fill="#173c31"/>
   <g className="ff-tower-floor-light">
    <path d={`M102 ${y+4}L269 ${y+29}V${y+61}L102 ${y+36}Z`} fill={complete?url("lit"):pending?url("glass"):"var(--tower-active)"} className="ff-tower-glass"/>
    <path d={`M279 ${y+27}L311 ${y+8}V${y+40}L279 ${y+58}Z`} fill={complete?"#14a55a":pending?"#9bacaa":"var(--tower-active)"} opacity=".87"/>
    {complete&&<path d={`M104 ${y+7}L266 ${y+31}V${y+36}L104 ${y+12}Z`} fill="#d1ffb9" opacity=".9" filter={url("glow")}/>}
    {active&&<path d={`M104 ${y+7}L267 ${y+31}V${y+57}L104 ${y+33}Z`} fill="var(--tower-active)" opacity=".7" filter={url("glow")}/>}
    {[0,1,2,3,4,5].map(j=>{const x=106+j*27.2;const a=y+6+j*4.05;return <g key={j}>
     <path d={`M${x} ${a}L${x+24} ${a+3.6}V${a+27}L${x} ${a+23.4}Z`} fill={complete?"#a1fbb3":pending?"#dfe7e0":"#fff4dd"} opacity={complete?".52":pending?".45":".68"}/>
     <path d={`M${x+3} ${a+4}l15 2.2M${x+3} ${a+6}l9 1.3`} stroke={pending?"#f4faf4":"#fffbe1"} strokeWidth="1.2" opacity=".95" strokeLinecap="round"/>
     <path d={`M${x+3} ${a+18}l13 2v3l-13 -2zM${x+5} ${a+21}v4M${x+15} ${a+23}v4M${x+11} ${a+14}l6 1v5l-6 -1z`} fill={pending?"#82948a":"#20563d"} opacity=".65" stroke={pending?"#82948a":"#20563d"} strokeWidth=".7"/>
     <path d={`M${x-1} ${a-3}v33`} stroke="#244b3e" strokeWidth="1.8"/>
    </g>})}
    <path d={`M292 ${y+21}V${y+52}M301 ${y+15}V${y+47}`} stroke="#244b3e" strokeWidth="1.5"/>
   </g>
   <path d={`M93 ${y+39}L273 ${y+66}L320 ${y+39}`} fill="none" stroke={done?url("gold"):"#637f6a"} strokeWidth={done?3.1:2.2} strokeLinejoin="round"/>
   {i===0&&<g><path d={`M163 ${y+14}L207 ${y+20.5}V${y+49}L163 ${y+42.5}Z`} fill={complete?"#1d8150":"#9eafa3"} stroke={done?url("gold"):"#426853"} strokeWidth="2"/><path d={`M166 ${y+17}L184 ${y+20}V${y+42}L166 ${y+39}Z M187 ${y+20.5}L204 ${y+23}V${y+45}L187 ${y+42.5}Z`} fill={complete?"#e8f9ba":"#dae5d8"} opacity=".9"/></g>}
  </g>})}
  <path d="M90 112L136 83 324 111 274 141Z" fill={done?"#274d3c":"#52675a"} stroke="#29483b" strokeWidth="2"/>
  <path d="M90 112L274 141 324 111V119L274 149 90 120Z" fill={done?url("gold"):"#819287"} stroke="#254b39" strokeWidth=".8"/>
  <path d="M100 108L137 87 309 112 273 133Z" fill="none" stroke={done?"#f9e4a2":"#b2c0b1"} strokeWidth="1.5"/>
  {done&&<g className="ff-tower-medallion"><circle cx="202" cy="71" r="29" fill={url("gold")} stroke="#fff0b5" strokeWidth="1.5"/><circle cx="202" cy="71" r="23" fill="#235337" stroke="#f6d67e"/><path d="M190 71l8 8 16-17" fill="none" stroke="#fff4bd" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>{[-1,1].map(side=><g key={side} transform={`translate(202 71) scale(${side} 1)`}>{[0,1,2,3,4].map(j=><ellipse key={j} cx={30+j*.3} cy={14-j*7} rx="4" ry="8" transform={`rotate(${j*9-34} ${30+j*.3} ${14-j*7})`} fill={url("gold")}/>)}</g>)}</g>}
  {[{x:77,y:380},{x:332,y:378},{x:49,y:392},{x:349,y:393}].map((t,i)=><g key={i}><ellipse cx={t.x} cy={t.y+10} rx="13" ry="5" fill="#7c9680" opacity=".3"/><path d={`M${t.x-8} ${t.y}h16l-3 12h-10z`} fill="#d4c9a6"/><ellipse cx={t.x} cy={t.y-10} rx="12" ry="17" fill="#386a42"/><ellipse cx={t.x-4} cy={t.y-15} rx="7" ry="10" fill="#729c53"/>{done&&<circle cx={t.x+9} cy={t.y+9} r="2.6" fill="#ffdf74"/>}</g>)}
  {done&&<g className="ff-tower-confetti" aria-hidden="true">{flecks.map(([x,y,r],i)=><g key={i} className="ff-tower-fleck" style={{animationDelay:(i%5)*.13+"s"}} transform={`translate(${x} ${y}) rotate(${r})`}>{i%3===0?<path d="M0 -10L2 -2 10 0 2 2 0 10 -2 2 -10 0 -2 -2Z" fill={url("gold")}/>:<path d="M-3 -5L4 -3 2 5 -5 3Z" fill={url("gold")}/>}</g>)}</g>}
 </svg>;
}
