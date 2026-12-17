import type { Metadata } from "next";
import knowledge from "@/data/cody-form-flow-knowledge.json";
import "./faq.css";
import FaqAnchor from "./faq-anchor";
export const metadata:Metadata={title:"Form Flow | Frequently asked questions",description:"Formation, pricing, accounts and business document delivery guidance."};
const groups=[["About and launch scope",["mission","independent","future-services","website-studio","agent-service","creator-resources"]],["Formation and pricing",["process","coverage","packages","fees","timing","questionnaire"]],["Accounts, review and delivery",["account","review","status","documents","portfolio","delivery"]],["Resources, Cody and payment safety",["resources","privacy","test"]]] as const;
const entries=new Map(knowledge.entries.map(e=>[e.id,e]));
export default function FaqPage(){return <main className="ff-faq"><FaqAnchor/><header><p className="ff-faq-kicker">FORM FLOW · KNOWLEDGE CENTER</p><h1>Frequently asked questions</h1><p>Practical guidance for starting your business and navigating Form Flow.</p><p className="ff-faq-notice">Preview only: checkout is simulated. No real payments or government filings are made.</p></header>{groups.map(([name,ids])=><section key={name}><h2>{name}</h2>{ids.map(id=>{const e=entries.get(id);if(!e)return null;return <details id={id} key={id}><summary>{e.question}</summary><p>{e.answer}</p>{e.href!=="/"?<a href={e.href}>Go to {e.href.slice(1)}</a>:null}</details>})}</section>)}<p><a href="/">Return to formation packages</a></p></main>}
