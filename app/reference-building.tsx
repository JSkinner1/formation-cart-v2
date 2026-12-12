import {useId} from "react";
import type {businessProgress} from "@/lib/business-progress";

// Actual selected illustration. Live milestones override the illustrative labels.
const source="/reference-building.webp";
const zones=[
 "247,577 313,567 590,579 590,676 313,676 247,672",
 "247,495 313,480 590,498 590,565 313,558 247,568",
 "247,413 313,397 590,419 590,490 313,474 247,491",
 "247,330 313,313 590,343 590,412 313,391 247,409",
 "247,247 313,230 590,264 590,337 313,307 247,326",
 "247,167 313,141 590,187 590,258 313,223 247,244"
];
const centers=[589,518,445,371,296,221];
const stageColors={blue:"#155eef",orange:"#ff8a00",green:"#078446",red:"#c51e36",neutral:"#526476"} as const;
export default function ReferenceBuilding({progress}:{progress:ReturnType<typeof businessProgress>}){
 const uid=useId().replace(/[^a-zA-Z0-9_-]/g,"");
 const clip=(i:number)=>"url(#"+uid+"-floor-"+i+")";
 const finished=progress.completed===6&&progress.stage==="FORMATION_COMPLETE";
 const names=[progress.test?"Test checkout":"Payment","Account setup","Application","Review","State filing","Business formed"];
 const artImage=<image href={source} x="0" y="0" width="644" height="718" preserveAspectRatio="none"/>;
 return <svg viewBox="0 0 644 718" role="img" aria-label={progress.completed+" of six milestones completed, "+progress.status} className={"ff-building-svg ff-reference-tower"+(finished?" ff-reference-finished":"")}>
  <defs>
   <clipPath id={uid+"-building"}><path d="M23 627L72 620 125 630 172 625 172 190 166 167 312 103 579 127 580 153 623 164 607 190 607 561 632 545 644 557 644 718 23 718Z"/></clipPath>
   {zones.map((zone,i)=><clipPath id={uid+"-floor-"+i} key={i}><polygon points={zone}/></clipPath>)}
   <linearGradient id={uid+"-gold"} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff5c7"/><stop offset=".5" stopColor="#d8a43c"/><stop offset="1" stopColor="#fff2b5"/></linearGradient>
  </defs>
  <rect x="22" y="8" width="622" height="710" rx="15" fill="#f8f1e7"/>
  {finished?artImage:<g clipPath={"url(#"+uid+"-building)"}>{artImage}</g>}
  {!finished&&progress.milestones.map((m,i)=><g key={i} clipPath={clip(i)} className={"ff-reference-floor ff-reference-"+m.state}>{artImage}{m.state==="current"||m.state==="attention"?<polygon points={zones[i]} fill={m.state==="attention"?"#c51e36":stageColors[progress.tone]} opacity=".16" style={{mixBlendMode:"screen"}}/>:null}</g>)}
  {progress.milestones.map((m,i)=>{const y=centers[i];const complete=m.state==="complete";const active=m.state==="current"||m.state==="attention";const color=complete?"#124c36":m.state==="attention"?"#c51e36":active?stageColors[progress.tone]:"#e6e8e3";const ink=complete||active?(progress.tone==="orange"&&active?"#2d1900":"#fff"):"#58675d";return <g key={i} className={"ff-reference-label ff-reference-label-"+m.state}>
   <path d={`M212 ${y}H250`} stroke={finished?"#f9df90":complete?"#4d9b71":active?color:"#b6c2b7"} strokeWidth="2.5" fill="none"/>
   <circle cx="230" cy={y} r="4.5" fill={finished?"#ffe69e":complete?"#88d99c":active?color:"#c9d1ca"}/>
   <circle cx="251" cy={y} r="4.5" fill={finished?"#fff6c7":complete?"#c7f5c8":active?color:"#c9d1ca"}/>
   <rect x="40" y={y-22} width="178" height="44" rx="19" fill={color} stroke={finished?"url(#"+uid+"-gold)":complete?"#3e9c69":active?color:"#b7c1b8"} strokeWidth="2.5"/>
   <text x="57" y={y+6} fill={ink} fontFamily="Arial,sans-serif" fontSize="20" fontWeight="700">{i+1}</text>
   <text x="82" y={y+5} fill={ink} fontFamily="Arial,sans-serif" fontSize="14" fontWeight="600">{names[i]}</text>
   {complete&&<path d={`M194 ${y}l5 5 8-10`} fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>}
   {m.state==="attention"&&<text x="199" y={y+5} fill="#fff" fontSize="18" fontWeight="700">!</text>}
  </g>})}
  {finished&&<g className="ff-reference-celebration" aria-hidden="true" fill="#fff2a5" stroke="#dbad36" strokeWidth=".8">{[[186,51],[478,126],[575,84],[137,163],[401,30],[290,57]].map(([x,y],i)=><path key={i} style={{animationDelay:i*.15+"s"}} d={`M${x} ${y-13}l3 10 10 3-10 3-3 10-3-10-10-3 10-3Z`}/>)}</g>}
 </svg>;
}
