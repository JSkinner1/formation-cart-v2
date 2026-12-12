import type {businessProgress} from "@/lib/business-progress";
export default function ClassicBuilding({progress}:{progress:ReturnType<typeof businessProgress>}){
 return (<svg viewBox="0 0 250 300" role="img" aria-label={progress.completed+" of 6 milestones completed"} className="ff-building-svg">
     <path d="M27 277H223M40 284H210" fill="none" stroke="#c2c9c5" strokeWidth="1.5"/>
     <path d="M68 60L164 60 188 43 188 261 164 277 68 277Z" fill="#e5e8e4" stroke="#88958b" strokeWidth="1.5"/>
     <path d="M68 60L92 43H188L164 60Z" fill="#f5f5ef" stroke="#88958b" strokeWidth="1.5"/>
     <path d="M110 43V29H145V43M128 29V17" fill="none" stroke="#88958b" strokeWidth="1.5" strokeLinecap="round"/>
     {progress.milestones.map((m,i)=>{const y=241-i*36;return <g key={m.label} className={"ff-building-floor ff-floor-"+m.state}>
      <path d={`M164 ${y}L188 ${y-17}V${y+16}L164 ${y+33}Z`} className="ff-floor-side"/>
      <rect x="68" y={y} width="96" height="33" rx="1" className="ff-floor-face"/>
      <path d={`M76 ${y+7}H98V${y+26}H76ZM105 ${y+7}H127V${y+26}H105ZM134 ${y+7}H156V${y+26}H134Z`} className="ff-floor-windows"/>
      <path d={`M173 ${y+2}L181 ${y-4}V${y+15}L173 ${y+21}Z`} className="ff-floor-windows"/>
     </g>})}
     <path d="M65 59H165L190 41M65 276H165L190 260" stroke="#29372f" strokeWidth="2" strokeLinecap="round" fill="none"/>
    </svg>);
}
