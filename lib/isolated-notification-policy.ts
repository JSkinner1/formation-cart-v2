// Pure safety gate: only one explicitly selected synthetic order may send test mail.
// Never treat a test notification as a payment receipt or provider acceptance as delivery.
export type LifecycleMailKind="APPLICATION_SUBMITTED"|"ACTION_REQUIRED"|"FORMATION_COMPLETE";
export type TestMailKind="RECEIPT"|"ADMIN_REGISTRATION"|"ADMIN_ORDER"|"ADMIN_APPLICATION"|LifecycleMailKind;
export type TestMailState="SENDING"|"ACCEPTED_BY_WIX"|"REVIEW_REQUIRED";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const site="234363f8-e614-4be8-bace-d44acccb3a8d";
const email=(v:unknown)=>typeof v==="string"?v.trim().toLowerCase():"";
export function approvedTestMail(env:Record<string,string|undefined>,row:{id:string;data:Record<string,unknown>},kind:TestMailKind){
 if(env.VERCEL_ENV!=="preview"||env.FORM_FLOW_TEST_EMAILS_ENABLED!=="true"||env.WIX_SITE_ID!==site||row.data.mode!=="TEST"||row.data.paymentStatus!=="SIMULATED"||!uuid.test(row.id)||env.FORM_FLOW_TEST_EMAIL_ORDER_ID!==row.id||row.data.title!=="TEST-"+row.id)return null;
 const recipient=email(env.FORM_FLOW_TEST_EMAIL_RECIPIENT),contactId=env.FORM_FLOW_TEST_EMAIL_CONTACT_ID;
 const key=env.WIX_CONTACT_READ_API_KEY||(env.FORM_FLOW_TEST_USE_EXISTING_CMS_CONTACT_READ==="true"&&env.WIX_CMS_LOCKED==="true"?env.WIX_CMS_API_KEY:undefined);
 if(!recipient||!recipient.includes("@")||recipient!==email(row.data.customerEmail)||!contactId||!uuid.test(contactId)||!key)return null;
 if(kind!=="RECEIPT"&&kind!=="ADMIN_ORDER"&&(row.data.registrationStatus!=="REGISTERED"||!row.data.memberId||!row.data.applicationId))return null;
 if((kind==="ADMIN_ORDER"||kind==="ADMIN_APPLICATION")&&env.FORM_FLOW_TEST_ADMIN_EMAILS_ENABLED!=="true")return null;
 if(kind!=="RECEIPT"&&kind!=="ADMIN_ORDER"&&kind!=="ADMIN_REGISTRATION"&&(env.FORM_FLOW_TEST_CUSTOMER_LIFECYCLE_EMAILS_ENABLED!=="true"||row.data.applicationStatus!=="SUBMITTED"))return null;
 const keys:Record<TestMailKind,string>={RECEIPT:"FORM_FLOW_TEST_RECEIPT_WEBHOOK",ADMIN_REGISTRATION:"FORM_FLOW_TEST_ADMIN_REGISTRATION_WEBHOOK",ADMIN_ORDER:"FORM_FLOW_TEST_ADMIN_ORDER_WEBHOOK",ADMIN_APPLICATION:"FORM_FLOW_TEST_ADMIN_APPLICATION_WEBHOOK",APPLICATION_SUBMITTED:"FORM_FLOW_TEST_APPLICATION_SUBMITTED_WEBHOOK",ACTION_REQUIRED:"FORM_FLOW_TEST_ACTION_REQUIRED_WEBHOOK",FORMATION_COMPLETE:"FORM_FLOW_TEST_FORMATION_COMPLETE_WEBHOOK"};
 const raw=env[keys[kind]];
 try{const url=new URL(raw??"");const p=url.pathname.split("/");
 if(url.origin!=="https://manage.wix.com"||url.username||url.password||url.search||url.hash||p.length!==6||p[1]!=="_api"||p[2]!=="webhook-trigger"||p[3]!=="report"||p[4]!==site||!uuid.test(p[5]))return null;
 return {url:url.toString(),recipient,contactId,site,key};
 }catch{return null;}
}
export function officialPuertoRicoEvidence(url:URL){
 return url.protocol==="https:"&&!url.username&&!url.password&&!url.port&&!url.hash&&!url.search&&["estado.pr.gov","www.estado.pr.gov","statedepartment.pr.gov","www.statedepartment.pr.gov","docs.pr.gov","rceweb.estado.pr.gov","cms.estado.pr.gov","bvirtualogp.pr.gov"].includes(url.hostname);
}

/** Derive a stable event key from committed server-owned data only, never request input. */
export function lifecycleEventKey(kind:LifecycleMailKind,data:Record<string,unknown>,answers:Record<string,unknown>,expected:string){
 if(data.createdBy!=="form-flow-server"||data.intakeStatus!=="SUBMITTED"||data.reviewConfirmed!==true||typeof data.memberId!=="string"||!data.memberId)return null;
 const simulation=answers.checkoutSimulation as Record<string,unknown>|undefined;
 if(!simulation||simulation.mode!=="simulation-only"||simulation.realPayment!==false||typeof simulation.reference!=="string"||!simulation.reference.startsWith("TEST-")||!uuid.test(simulation.reference.slice(5)))return null;
 if(kind==="APPLICATION_SUBMITTED"){
  const confirmation=data.submissionConfirmationId;
  if(typeof confirmation!=="string"||!/^FF-\d{4}-[0-9a-f-]{36}$/i.test(confirmation)||confirmation!==expected)return null;
  return kind+":"+confirmation;
 }
 if(kind==="ACTION_REQUIRED"){
  const follow=answers.customerFollowUp as Record<string,unknown>|undefined;
  if(data.reviewStatus!=="NEEDS_INFORMATION"||data.formationStatus==="ACCEPTED"||!follow||follow.status!=="OPEN"||typeof follow.id!=="string"||!uuid.test(follow.id)||follow.id!==expected)return null;
  return kind+":"+follow.id;
 }
 const portfolio=answers.formationPortfolio as Record<string,unknown>|undefined;
 if(data.reviewStatus!=="APPROVED"||data.formationStatus!=="ACCEPTED"||typeof data.filingConfirmation!=="string"||!data.filingConfirmation.trim()||!portfolio||portfolio.test!==true||portfolio.version!==1||typeof portfolio.id!=="string"||!uuid.test(portfolio.id)||portfolio.id!==expected||typeof portfolio.documentHash!=="string"||!portfolio.documentHash||typeof portfolio.acceptanceHash!=="string"||!portfolio.acceptanceHash)return null;
 const follow=answers.customerFollowUp as Record<string,unknown>|undefined;
 if(follow&&follow.status!=="RESOLVED")return null;
 // One completion notification per business, even if a portfolio is re-released.
 return kind;
}

// Bind the owner-selected simulator inbox to a single server-assigned test order.
// No user-supplied order identifier can widen email dispatch authorization.
export function assignedSimulationAttempt(env:Record<string,string|undefined>,receiptEmail:unknown,attempt:string){
 const isolated=phase7Mail(env);
 if(isolated&&email(receiptEmail)===isolated.customer)return isolated.order;
 const configured=env.FORM_FLOW_TEST_EMAIL_ORDER_ID;
 if(env.VERCEL_ENV==="preview"&&env.WIX_SITE_ID===site&&env.FORM_FLOW_TEST_EMAILS_ENABLED==="true"&&env.FORM_FLOW_OWNER_SIMULATION_ENABLED==="true"&&configured&&uuid.test(configured)&&email(receiptEmail)&&email(receiptEmail)===email(env.FORM_FLOW_TEST_EMAIL_RECIPIENT))return configured;
 return attempt;
}

// The private preview has its own site, a single simulated checkout and two fixed recipients.
export function phase7Mail(env:Record<string,string|undefined>){
 if(env.PHASE7_TEST_MAIL_ENABLED==="false"||env.VERCEL_ENV!=="preview"||env.VERCEL_GIT_COMMIT_REF!=="obsidian-phase7-integration"||env.NEXT_PUBLIC_PHASE7_ISOLATED!=="true"||env.WIX_SITE_ID!=="07296dba-b0ce-4e8f-a78a-328c809ca5c4"||env.FORM_FLOW_LIVE_CHECKOUT_ENABLED!=="false"||env.FORM_FLOW_PAID_ACTIVATION_ENABLED!=="false"||env.WIX_CMS_LOCKED!=="true"||!env.WIX_CMS_API_KEY)return null;
 try{
 const {customer,admin,order}=JSON.parse(env.PHASE7_TEST_MAIL||"{}") as Record<string,string>;
 if(!customer||!admin||admin===customer||![customer,admin].every(v=>/^[^\s@,;]+@[^\s@,;]+$/.test(v))||!uuid.test(order))return null;
 return {customer,admin,order,site:env.WIX_SITE_ID,key:env.WIX_CMS_API_KEY};
 }catch{return null;}
}
