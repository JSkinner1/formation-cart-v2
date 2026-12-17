export const messages = {
 RECEIPT:["Your simulated order receipt","Order recorded","Your test checkout succeeded. No money was collected. Return to the checkout tab to finish setting up your account."],
 ADMIN_ORDER:["Simulated order received","Checkout recorded","The test customer completed simulated checkout. Account setup is the next step."],
 WELCOME:["Your customer account is ready","Welcome to Skinner One","Your test account is connected to your order. Sign in to continue your formation application."],
 ADMIN_REGISTRATION:["Customer account created","Registration complete","The test customer account is now linked to the simulated order."],
 APPLICATION_SUBMITTED:["We received your application","Ready for review","Your test application was submitted. Follow its progress in your dashboard."],
 ADMIN_APPLICATION:["Application ready for review","Review the application","The test customer submitted an application. Review it in the staff portal. No government filing is authorized."],
 ACTION_REQUIRED:["Your application needs attention","One more step","Sign in to see the request and respond securely from your dashboard."],
 FORMATION_COMPLETE:["Simulation complete","Formation review complete","The simulated formation is complete. This is a test result only. No government filing was made."],
 DOCUMENT_READY:["Your test document is ready","Document ready","Sign in to review your newly released test document in your secure workspace."],
 REGISTRATION_REMINDER:["Finish setting up your test account","Continue account setup","Your simulated order is awaiting registration. Return to the original checkout session to continue."],
 APPLICATION_REMINDER:["Continue your test application","Pick up where you left off","Your test application is still in progress. Sign in to continue."],
 CUSTOMER_CHECK:["Customer email check","Your customer workspace","This checks the new customer email design and delivery route. No order was placed by this check."],
 ADMIN_CHECK:["Staff email check","Your staff workspace","This checks the new administrator email design and delivery route. No application requires action."]
} as const;
export type NoticeKind=keyof typeof messages;
export function buildMail(kind:NoticeKind,address:string,detail=""){
 const admin=kind.startsWith("ADMIN_");
 const [subject,title,copy]=messages[kind];
 const host="https://formation-cart-v2-git-obsidian-phase7-integration-form-flow3.vercel.app";
 const link=host+(admin?"/admin/login":kind==="DOCUMENT_READY"?"/documents":kind==="RECEIPT"||kind==="REGISTRATION_REMINDER"?"/":"/dashboard");
 const img="https://static.wixstatic.com/media/72ae3e_e7e0c7e635d54222bb18f7d26b2774b1~mv2.jpeg";
 const html=`<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#e7ebf0;font-family:Arial,Helvetica,sans-serif"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 10px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;background:#10151e;border-radius:28px;color:#fff"><tr><td background="${img}" bgcolor="#18212c" style="background-image:url('${img}');background-size:cover;background-position:center;border-radius:28px 28px 0 0;padding:34px 25px 64px">
<span style="display:inline-block;background:#111823;border:1px solid #8794a2;border-radius:40px;padding:10px 18px;color:white;font-size:20px;font-weight:bold;letter-spacing:-.6px">Skinner One</span></td></tr>
<tr><td style="padding:20px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-radius:22px;background:#202936;border:1px solid #495667"><tr><td style="padding:28px 22px;color:#f7faff">
<div style="font-size:11px;letter-spacing:2px;color:#c2d8ee;font-weight:bold">${admin?"STAFF":"CUSTOMER"} &nbsp; / &nbsp; TEST ONLY</div>
<h1 style="font-size:29px;line-height:35px;letter-spacing:-1px;margin:18px 0">${title}</h1><p style="font-size:16px;line-height:25px;color:#e0e7ef">${copy}</p>${detail?"<p style='color:#eef5ff;font-size:15px'>"+detail.replace(/[<>&]/g,"")+"</p>":""}
<a href="${link}" style="display:inline-block;background:#eef6ff;color:#111b27;padding:14px 21px;border-radius:32px;font-size:15px;font-weight:bold;text-decoration:none;margin:10px 0">${admin?"Open staff portal":kind==="RECEIPT"||kind==="REGISTRATION_REMINDER"?"View formation preview":kind==="DOCUMENT_READY"?"View documents":"Open dashboard"} &rarr;</a>
</td></tr></table><p style="color:#bdc9d7;font-size:12px;line-height:19px;text-align:center;margin:20px 0 4px">Skinner One &nbsp; · &nbsp; Isolated preview<br>No real payment or government filing.</p></td></tr></table></td></tr></table></body></html>`;
 return {type:"TRANSACTIONAL",senderName:"Skinner One",emailSubject:"TEST — "+subject,emailHtmlContent:html,toRecipients:[{emailAddress:address}]};
}
