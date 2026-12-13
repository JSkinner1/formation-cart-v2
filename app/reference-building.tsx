import {useId} from "react";
import type {businessProgress} from "@/lib/business-progress";

// Actual selected illustration. Live milestones override the illustrative labels.
const source="https://static.wixstatic.com/media/72ae3e_1f344c58787242c2920c50b2cee10cf8~mv2.jpg";
// Each mask follows the full architectural floor band, left facade through
// both glass faces, using the shared boundaries of the actual artwork.
const zones=[
 "180,580 247,567 313,561 607,571 607,678 313,678 247,674 180,651",
 "180,498 247,489 313,479 607,494 607,571 313,561 247,567 180,580",
 "180,414 247,410 313,396 607,416 607,494 313,479 247,489 180,498",
 "180,348 247,327 313,309 607,342 607,416 313,396 247,410 180,414",
 "180,264 247,244 313,225 607,264 607,342 313,309 247,327 180,348",
 "180,187 247,164 313,142 607,189 607,264 313,225 247,244 180,264"
];
const centers=[589,518,445,371,296,221];
const stageColors={blue:"#155eef",orange:"#ff8a00",green:"#078446",red:"#c51e36",neutral:"#526476"} as const;
export default function ReferenceBuilding({progress}:{progress:ReturnType<typeof businessProgress>}){
 const uid=useId().replace(/[^a-zA-Z0-9_-]/g,"");
 const finished=progress.completed===6&&progress.stage==="FORMATION_COMPLETE";
 const names=[progress.test?"Test checkout":"Payment","Account setup","Application","Review","State filing","Business formed"];
 // Render the full-resolution original without stretching it. Its bottom
 // screenshot border is excluded by the SVG viewport. The old local WebP
 // remains underneath as an automatic visual fallback if CDN loading fails.
 const artImage=<g><image href="/reference-building.webp" x="0" y="0" width="644" height="718" preserveAspectRatio="none"/><image href={source} x="0" y="0" width="644" height="817" preserveAspectRatio="none"/></g>;
 return <svg viewBox="0 0 644 718" role="img" aria-label={progress.completed+" of six milestones completed, "+progress.status} className={"ff-building-svg ff-reference-tower"+(finished?" ff-reference-finished":"")}>
  <defs>
   <clipPath id={uid+"-building"}><path d="M23 627L72 620 125 630 172 625 172 190 166 167 312 103 579 127 580 153 623 164 607 190 607 561 632 545 644 557 644 718 23 718Z"/></clipPath>
   <linearGradient id={uid+"-gold"} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff5c7"/><stop offset=".5" stopColor="#d8a43c"/><stop offset="1" stopColor="#fff2b5"/></linearGradient>
  </defs>
  <rect x="22" y="8" width="622" height="710" rx="15" fill="#f8f1e7"/>
  {finished?artImage:<g clipPath={"url(#"+uid+"-building)"}>{artImage}</g>}
  {/* Paint actual SVG polygons, not filters on an external image. This
      makes the full floor animate reliably in mobile Safari. */}
  {!finished&&progress.milestones.map((m,i)=>{
    if(m.state==="complete")return null;
    const active=m.state==="current"||m.state==="attention";
    const color=m.state==="attention"?"#c51e36":stageColors[progress.tone];
    return <g key={i} className={"ff-reference-floor ff-reference-"+m.state}>
      {active?<><polygon points={zones[i]} fill={color} opacity=".32" style={{mixBlendMode:"color"}}/><polygon points={zones[i]} fill={color} opacity=".18"/><polygon points={zones[i]} fill="#091712" opacity=".10" className="ff-reference-floor-pulse"/></>:<polygon points={zones[i]} fill="#172821" opacity=".80"/>}
    </g>;
  })}
  {progress.milestones.map((m,i)=>{const y=centers[i];const complete=m.state==="complete";const active=m.state==="current"||m.state==="attention";const color=complete?"#124c36":m.state==="attention"?"#c51e36":active?stageColors[progress.tone]:"#e6e8e3";const ink=complete||active?(progress.tone==="orange"&&active?"#2d1900":"#fff"):"#58675d";return <g key={i} className={"ff-reference-label ff-reference-label-"+m.state}>
   <path d={`M212 ${y}H250`} stroke={finished?"#f9df90":complete?"#4d9b71":active?color:"#b6c2b7"} strokeWidth="2.5" fill="none"/>
   <circle cx="230" cy={y} r="4.5" fill={finished?"#ffe69e":complete?"#88d99c":active?color:"#c9d1ca"}/>
   <circle cx="251" cy={y} r="4.5" fill={finished?"#fff6c7":complete?"#c7f5c8":active?color:"#c9d1ca"}/>
   <rect x="39" y={y-23} width="180" height="46" rx="19" fill={color} stroke={finished?"url(#"+uid+"-gold)":complete?"#3e9c69":active?color:"#b7c1b8"} strokeWidth="2.5"/>
   <text x="57" y={y+6} fill={ink} fontFamily="Arial,sans-serif" fontSize="20" fontWeight="700">{i+1}</text>
   <text x="82" y={y+5} fill={ink} fontFamily="Arial,sans-serif" fontSize="14" fontWeight="600">{names[i]}</text>
   {complete&&<path d={`M194 ${y}l5 5 8-10`} fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>}
   {m.state==="attention"&&<text x="199" y={y+5} fill="#fff" fontSize="18" fontWeight="700">!</text>}
  </g>})}
  {finished&&<g className="ff-reference-celebration" aria-hidden="true" fill="#fff2a5" stroke="#dbad36" strokeWidth=".8">{[[186,51],[478,126],[575,84],[137,163],[401,30],[290,57]].map(([x,y],i)=><path key={i} style={{animationDelay:i*.15+"s"}} d={`M${x} ${y-13}l3 10 10 3-10 3-3 10-3-10-10-3 10-3Z`}/>)}</g>}
 </svg>;
}
