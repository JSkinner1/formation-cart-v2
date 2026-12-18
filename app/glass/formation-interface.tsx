"use client";
import {publicWebsite} from "./phase7-site";
import {useState,type ReactNode} from "react";
import {packageBenefits} from "./phase7-package-benefits";
import {STATES,ENTITY_TYPES,PACKAGE_NAMES,PACKAGE_DETAILS,type PackageName} from "@/lib/pricing";
import AccountAccess from "../account-access";
import AppearanceSwitch from "../appearance-switch";
import BusinessAssistant from "../business-assistant";
import styles from "./formation-interface.module.css";

const paths={
 layers:"m12 3 10 5-10 5L2 8l10-5ZM2 12l10 5 10-5M2 16l10 5 10-5",
 monitor:"M3 4h18v13H3zM8 21h8m-4-4v4",
 shield:"m12 3 8 3v6c0 5-4 8-8 10-4-2-8-5-8-10V6l8-3Zm-4 9 3 3 5-6",
 file:"M14 3H5v18h14V8l-5-5Zm0 0v5h5M8 12h8M8 16h6",
 chart:"M3 21h18M4 18v-5h4v5m2 0V9h4v9m2 0V4h4v14",
 help:"M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18Zm-3 6a3 3 0 1 1 5 2c-2 1-2 2-2 3m0 3h.01",
 grid:"M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z",
 pin:"M12 22s8-8 8-13a8 8 0 1 0-16 0c0 5 8 13 8 13Zm0-16a3 3 0 1 0 0 6 3 3 0 1 0 0-6Z",
 chevron:"m6 9 6 6 6-6",
 arrow:"M3 12h17m-6-6 6 6-6 6",
 check:"m5 12 4 4L19 6",
 circlecheck:"M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-5 10 3 3 6-6",
 person:"M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM4 21v-3c0-6 16-6 16 0v3Z",
 home:"m3 11 9-8 9 8v10h-6v-7H9v7H3Z"
};
type Glyph=keyof typeof paths;
function Icon({name}:{name:Glyph}){return <svg className={styles.icon} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>}
const services:{label:string;href:string;icon:Glyph}[]=[
 {label:"Form a Business",href:"/",icon:"layers"},{label:"Website & Branding",href:"/website-studio",icon:"monitor"},{label:"Compliance Center",href:"/dashboard#compliance",icon:"shield"},{label:"Contract Library",href:"/resources",icon:"file"},{label:"Growth Resources",href:"/resources",icon:"chart"},{label:"My Businesses",href:"/dashboard",icon:"layers"},{label:"Help Center",href:"/faq",icon:"help"}
];
const apps:{label:string;href:string;icon:Glyph}[]=[
 {label:"Form a Business",href:"/",icon:"layers"},{label:"Build a Website",href:"/website-studio",icon:"monitor"},{label:"Brand Assets",href:"/faq#future-services",icon:"layers"},{label:"Resources",href:"/resources",icon:"file"},{label:"More Services",href:"/faq#future-services",icon:"grid"}
];
function GlassSelect({id,label,icon,value,onChange,locked,children}:{id:string;label:string;icon:Glyph;value:string;onChange:(v:string)=>void;locked:boolean;children:ReactNode}){
 return <div className={styles.field}><label htmlFor={id}>{label}</label><div className={styles.capsule}><Icon name={icon}/><select id={id} value={value} disabled={locked} onChange={e=>onChange(e.target.value)}>{children}</select><Icon name="chevron"/></div></div>;
}
type Props={step:number;stateCode:string;entityType:string;packageName:PackageName;locked:boolean;onState:(v:string)=>void;onEntity:(v:string)=>void;onPackage:(v:PackageName)=>void;fee:number|null;total:number|null;onContinue:()=>void;children:ReactNode};
const money=(v:number|null)=>v===null?"Pending":"$"+v.toFixed(2);
export default function FormationGlass(p:Props){
 const [expanded,setExpanded]=useState(false);
 return <div className={"so-native "+styles.scene}>
   
   <div className={styles.dock}><a href={publicWebsite}><Icon name="home"/>Website</a><a href="/faq"><Icon name="help"/>Help</a><a href="/documents"><Icon name="file"/>Documents</a><AppearanceSwitch/></div>
   <main className={styles.workspace}>
     <div className={styles.mainWindow}>
       <aside className={styles.sidebar} data-expanded={expanded} aria-label="Service navigation"><button type="button" className={styles.railToggle} aria-expanded={expanded} aria-label={expanded?"Collapse service menu":"Expand service menu"} onClick={()=>setExpanded(v=>!v)}><Icon name="grid"/></button>
         <div className={styles.brand}><span>S1</span><div><strong>Skinner One</strong><small>Business Formation Platform</small></div></div>
         <nav className={styles.serviceList}>{services.map((s,i)=><a key={s.label} href={s.href} title={s.label} aria-label={s.label} aria-current={i===0?"page":undefined}><Icon name={s.icon}/><span>{s.label}</span></a>)}</nav>
         <div className={styles.account}><Icon name="person"/><AccountAccess compact/></div>
       </aside>
       <div className={styles.center}>
         <nav className={styles.apps} aria-label="Platform services">{apps.map((a,i)=><a key={a.label} href={a.href} aria-current={i===0?"page":undefined}><Icon name={a.icon}/><span>{a.label}</span></a>)}</nav>
         <section className={styles.stage}>
           <header className={styles.heading}><p>BUSINESS FORMATION</p><h1>{["Start Your Business","Choose your formation experience.","Know exactly what you’ll pay.","Complete your formation purchase."][p.step]}</h1><div>{["Select a state, entity type, and package to get started.","Choose the support that fits the business you’re building.","Review your state-specific requirements and transparent pricing.","Review your order and explore the branded guest checkout in test mode."][p.step]}</div></header>
           {p.step===0?<div className={styles.form}>
             <GlassSelect id="state" label="State" icon="pin" value={p.stateCode} onChange={p.onState} locked={p.locked}>{STATES.map(([code,name])=><option key={code} value={code}>{name}</option>)}</GlassSelect>
             <GlassSelect id="entity" label="Entity Type" icon="layers" value={p.entityType} onChange={p.onEntity} locked={p.locked}>{ENTITY_TYPES.map(t=><option key={t} value={t}>{t}</option>)}</GlassSelect>
             <fieldset className={styles.packages}><legend>Formation Package</legend><div>{PACKAGE_NAMES.map(name=><label key={name} className={styles.package} data-selected={p.packageName===name}><span><Icon name="layers"/>{name}</span><strong>${PACKAGE_DETAILS[name].price}</strong><input type="radio" name="quick-package" value={name} checked={p.packageName===name} disabled={p.locked} onChange={()=>p.onPackage(name)}/><ul className={styles.benefits}>{packageBenefits[name].map(item=><li key={item}>{item}</li>)}</ul></label>)}</div></fieldset>
             <div className={styles.actions}><button type="button" onClick={p.onContinue}>Continue <Icon name="arrow"/></button></div>
           </div>:<div className={styles.detail}><ol className={styles.steps} aria-label="Formation progress">{["Business","Package","Review","Checkout"].map((s,i)=><li key={s} aria-current={p.step===i?"step":undefined}>{s}</li>)}</ol>{p.children}</div>}
         </section>
       </div>
     </div>
     <aside className={styles.context} aria-label="Order information">
       <section className={styles.window}><h2><Icon name="layers"/>Your Order</h2><dl><div><dt>{p.packageName}</dt><dd>{money(Number(PACKAGE_DETAILS[p.packageName].price))}</dd></div><div><dt>Remaining state filing fee</dt><dd>{money(p.fee)}</dd></div><div className={styles.total}><dt>Total</dt><dd>{money(p.total)}</dd></div></dl></section>
       <section className={styles.window}><h2><Icon name="circlecheck"/>What's Included</h2><ul>{packageBenefits[p.packageName].map(t=><li key={t}><Icon name="check"/>{t}</li>)}</ul></section>
       <BusinessAssistant embedded/>
     </aside>
   </main>
   <footer className={styles.safety} role="note"><strong>Development preview.</strong> The simulator saves a private test order record. No real orders, payments or paid entitlements are created.</footer>
 </div>;
}

/** Reuse the approved formation shell, glass materials, rail, dock and service navigation. */
export function StudioGlassFrame({staff,children,context,spatial=false,navigation,consultation}:{staff:boolean;children:ReactNode;context:ReactNode;spatial?:boolean;navigation?:ReactNode;consultation?:ReactNode}){
 const [expanded,setExpanded]=useState(false);
 if(spatial&&!staff)return <div className={"so-native "+styles.scene+" "+styles.studioScene+" "+styles.spatialScene} data-spatial-intake="true">
  <details className={styles.spatialMenu}><summary><Icon name="grid"/> Studio menu</summary><div className={styles.spatialMenuPanel}>
   {navigation}
   <nav aria-label="Service navigation">{services.map(a=><a key={a.label} href={a.href}><Icon name={a.icon}/>{a.label}</a>)}{apps.filter(a=>!services.some(s=>s.href===a.href&&s.label===a.label)).map(a=><a key={a.label} href={a.href}><Icon name={a.icon}/>{a.label}</a>)}</nav>
   <nav aria-label="Studio links"><a href={publicWebsite}><Icon name="home"/>Website</a><a href="/faq"><Icon name="help"/>Help</a><a href="/documents"><Icon name="file"/>Documents</a></nav><AppearanceSwitch/><AccountAccess compact/>
  </div></details>
  <main className={styles.spatialWorkspace}><section className={styles.spatialStage} aria-label="Website design studio">{children}</section>
   <aside className={styles.spatialContext} aria-label="Studio information">{context}</aside>
  </main>
  <div className={styles.spatialAssistant}>{consultation??<BusinessAssistant embedded/>}</div>
  <footer className={styles.spatialSafety} role="note"><strong>Development preview.</strong> Test projects only. No real charges, website publication or ownership transfers.</footer>
 </div>;
 return <div className={"so-native "+styles.scene+" "+styles.studioScene}>
  <div className={styles.dock}><a href={publicWebsite}><Icon name="home"/>Website</a><a href="/faq"><Icon name="help"/>Help</a><a href="/documents"><Icon name="file"/>Documents</a><AppearanceSwitch/></div>
  <main className={styles.workspace}>
   <div className={styles.mainWindow}>
    <aside className={styles.sidebar} data-expanded={expanded} aria-label="Service navigation"><button type="button" className={styles.railToggle} aria-expanded={expanded} aria-label={expanded?"Collapse service menu":"Expand service menu"} onClick={()=>setExpanded(v=>!v)}><Icon name="grid"/></button>
     <nav className={styles.serviceList}>{services.map(s=><a key={s.label} href={s.href} title={s.label} aria-label={s.label} aria-current={s.href==="/website-studio"?"page":undefined}><Icon name={s.icon}/><span>{s.label}</span></a>)}{staff&&<a href="/admin/filings" aria-label="Formation operations" title="Formation operations"><Icon name="shield"/><span>Formation operations</span></a>}</nav>
     <div className={styles.account}><Icon name="person"/><AccountAccess compact/></div>
    </aside>
    <div className={styles.center}><nav className={styles.apps} aria-label="Platform services">{apps.map(a=><a key={a.label} href={a.href} aria-current={a.href==="/website-studio"?"page":undefined}><Icon name={a.icon}/><span>{a.label}</span></a>)}</nav>
     <section className={styles.stage} aria-label={staff?"Administrator website studio":"Website design studio"}>{children}</section>
    </div>
   </div>
   <aside className={styles.context} aria-label="Studio information"><section className={styles.window}>{context}</section><BusinessAssistant embedded/></aside>
  </main>
  <footer className={styles.safety} role="note"><strong>Development preview.</strong> Test projects only. No real charges, website publication or ownership transfers.</footer>
 </div>;
}
