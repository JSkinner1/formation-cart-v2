"use client";
import {useState} from "react";
import "./custom-checkout.css";
type Props={stateName:string;stateCode:string;entityType:string;packageName:string;quote:{packagePrice:number;remainingGovernmentFee:number;governmentFee:number;includedCoverage:number;total:number};email:string;onEmail:(v:string)=>void;busy:boolean;error:string;declined:boolean;onPay:(outcome:"success"|"declined")=>Promise<void>};
const money=(v:number)=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(v);
function Lock(){return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg>;}
export default function CustomCheckout(p:Props){
 const [outcome,setOutcome]=useState<"success"|"declined">("success");
 return <section className="ff-custom-checkout" aria-label="Form Flow custom checkout">
  <div className="ff-cc-top"><div><span className="ff-cc-brand">Form Flow</span><span className="ff-cc-tag">FORMATION SERVICES</span></div><span className="ff-cc-secure"><Lock/> TEST CHECKOUT</span></div>
  <div className="ff-cc-banner" role="note"><strong>Design &amp; payment simulation</strong><span>No money is collected. Use a test email and the preloaded test card; never enter real card or banking information.</span></div>
  <div className="ff-cc-grid">
   <form className="ff-cc-main" onSubmit={e=>{e.preventDefault();if(!p.busy)void p.onPay(outcome);}}>
    <div className="ff-cc-section"><div className="ff-cc-heading"><span>01</span><h2>Contact details</h2></div><p>Your receipt and account setup will use this email.</p><label htmlFor="ff-cc-email">Email address</label><input id="ff-cc-email" type="email" autoComplete="email" required maxLength={254} value={p.email} disabled={p.busy} onChange={e=>p.onEmail(e.target.value)} placeholder="you@example.com"/><small>No account is needed before checkout.</small></div>
    <div className="ff-cc-section"><div className="ff-cc-heading"><span>02</span><h2>Payment details</h2></div><p>One-time payment. All amounts are shown in USD.</p>
     <div className="ff-cc-card"><div className="ff-cc-cardtop"><span><svg width="22" height="16" viewBox="0 0 24 18" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><rect x="1" y="1" width="22" height="16" rx="3"/><path d="M1 6h22M4 13h5"/></svg> Credit or debit card</span><span className="ff-cc-cardmark">TEST</span></div>
     <div className="ff-cc-field-label">Card number</div><div className="ff-cc-fakefield" aria-label="Preloaded test card ending 4242"><span>•••• &nbsp; •••• &nbsp; •••• &nbsp; 4242</span><Lock/></div>
     <div className="ff-cc-fields"><div><div className="ff-cc-field-label">Expiration</div><div className="ff-cc-fakefield">MM / YY</div></div><div><div className="ff-cc-field-label">Security code</div><div className="ff-cc-fakefield">•••</div></div></div>
     <small>Illustrative, non-editable fields. A secure payment provider component is required for actual card entry.</small></div>
     <fieldset className="ff-cc-scenario"><legend>Test payment outcome</legend><label><input type="radio" name="testOutcome" checked={outcome==="success"} disabled={p.busy} onChange={()=>setOutcome("success")}/> Approved</label><label><input type="radio" name="testOutcome" checked={outcome==="declined"} disabled={p.busy} onChange={()=>setOutcome("declined")}/> Declined</label></fieldset>
     {p.error&&<div className="ff-cc-error" role="alert">{p.error}</div>}{p.declined&&<div className="ff-cc-error" role="alert"><strong>Test payment declined.</strong> No charge was made. Select Approved to try again.</div>}
     <button className="ff-cc-pay" type="submit" disabled={p.busy||!p.email.trim()}>{p.busy?"Processing test payment…":"Simulate payment · "+money(p.quote.total)}</button>
     <div className="ff-cc-footnote"><Lock/> No actual card data or payment is submitted.</div>
    </div>
   </form>
   <aside className="ff-cc-summary"><p className="ff-cc-kicker">YOUR FORMATION</p><h2>Order summary</h2><div className="ff-cc-selection"><div className="ff-cc-emblem" aria-hidden="true"><svg width="27" height="28" viewBox="0 0 28 30" fill="none" stroke="currentColor" strokeWidth="1.3"><path d="M3 27h22M6 27V12l8-5 8 5v15M14 7V2l7 3-7 4M10 16v3m8-3v3m-8 3v3m8-3v3"/></svg></div><div><strong>{p.packageName}</strong><small>{p.stateName} · {p.entityType}</small></div></div>
   <dl className="ff-cc-prices"><div><dt>Formation service</dt><dd>{money(p.quote.packagePrice)}</dd></div><div><dt>Government filing fees</dt><dd>{money(p.quote.governmentFee)}</dd></div><div className="ff-cc-credit"><dt>Included filing fee benefit</dt><dd>−{money(p.quote.includedCoverage)}</dd></div><div className="ff-cc-sub"><dt>Remaining government fees</dt><dd>{money(p.quote.remainingGovernmentFee)}</dd></div><div className="ff-cc-total"><dt>Total today <small>USD · one-time</small></dt><dd>{money(p.quote.total)}</dd></div></dl>
   <div className="ff-cc-next"><h3>What happens next?</h3><ol><li>Receive your order confirmation.</li><li>Create your Form Flow account.</li><li>Complete your formation application.</li></ol></div><p className="ff-cc-trust">Transparent pricing. A guided formation experience.</p></aside>
  </div><footer className="ff-cc-footer"><span>Form Flow</span><span>Formation made simple.</span></footer>
 </section>;
}
