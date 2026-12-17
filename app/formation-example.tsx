import {publicWebsite} from "@/app/glass/phase7-site";
export default function FormationExample({registration=false}:{registration?:boolean}){
 return <details className="ff-formation-help">
  <summary>{registration?"Need help creating your account?":"Need help completing your application?"}</summary>
  <p>We're here to help. The examples below are fictional and are not information to copy into your application.</p>
  {registration?<dl><div><dt>First name</dt><dd>Alex</dd></div><div><dt>Last name</dt><dd>Morgan</dd></div><div><dt>Email and confirm email</dt><dd>Use the same email address you entered at checkout.</dd></div><div><dt>Password</dt><dd>Choose your own unique password. Never share it with support.</dd></div></dl>:<dl>
   <div><dt>Proposed business name</dt><dd>Example Studio LLC (illustrative LLC name; use your selected entity's required suffix).</dd></div>
   <div><dt>Contact name</dt><dd>Alex Morgan</dd></div>
   <div><dt>Contact email</dt><dd>alex@example.com (use your own contact email).</dd></div>
   <div><dt>Contact phone</dt><dd>(202) 555-0142 (use your own phone number).</dd></div>
   <div><dt>Business purpose, when asked</dt><dd>Providing graphic design services.</dd></div>
   <div><dt>Business address, owners and registered agent</dt><dd>Enter your actual information and follow the instructions for your state and entity. Do not use a fictitious address or agent.</dd></div>
  </dl>}
  <p>Not sure what a field means? Contact Form Flow customer service through our website before submitting. Do not send passwords, Social Security numbers or payment details by email.</p>
  <a href={publicWebsite} target="_blank" rel="noreferrer">Visit Form Flow for assistance</a>
 </details>;
}
