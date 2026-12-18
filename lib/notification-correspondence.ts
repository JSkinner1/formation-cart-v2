import {messages,type NoticeKind} from "./phase7-mail";
import type {WebsiteEmailEvent} from "./website-studio-email-policy";
const origin="https://formation-cart-v2-git-obsidian-phase7-integration-form-flow3.vercel.app";
const escape=(value:string)=>value.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));
type Letter={family:"formation"|"studio";audience:"customer"|"admin";subject:string;title:string;message:string;action:string;path:string;detail?:string;reference?:string};
function letter(v:Letter,address:string){
 const studio=v.family==="studio",admin=v.audience==="admin";
 const colors=studio?{outer:"#101113",paper:"#101114",header:"#090a0c",ink:"#f4f5f7",secondary:"#c3c7ce",line:"#363a42",button:"#eef0f3",buttonInk:"#111216",footer:"#a8aeb7",brand:"#c2c8d2"}:{outer:"#18222e",paper:"#263441",header:"#263441",ink:"#f3f6fa",secondary:"#d2dce4",line:"#738493",button:"#344552",buttonInk:"#ffffff",footer:"#c4d0db",brand:"#dce6ef"};
 const brand=studio?"Website Studio":"Form Flow",subtitle=studio?"DESIGN & DEVELOPMENT":"BUSINESS FORMATION",url=origin+v.path;
 const detail=v.detail?'<tr><td style="padding:0 0 20px;color:'+colors.ink+';font-size:15px;line-height:23px">'+escape(v.detail)+'</td></tr>':"";
 const reference=v.reference?'<tr><td style="border-top:1px solid '+colors.line+';padding:18px 0 2px;color:'+colors.secondary+';font-size:11px;line-height:17px;letter-spacing:1px">PROJECT REFERENCE</td></tr><tr><td style="color:'+colors.ink+';font:12px/20px Consolas,monospace;overflow-wrap:anywhere;word-break:break-all;padding:0 0 20px">'+escape(v.reference)+'</td></tr>':"";
 // Formation uses the protected, already-approved Smoke & Slate artwork. This is a static
 // shared asset (not a tracking URL); each surface keeps an opaque bgcolor fallback.
 const water=origin+"/obsidian-phase7/water-dark.jpg";
 const outerSurface=studio?"":' background="'+water+'" style="background-color:'+colors.outer+';background-image:url('+water+');background-position:center top;background-size:cover;background-repeat:no-repeat"';
 const paperSurface=studio?"":';background-color:rgba(15,23,32,.65);border-radius:26px;border-collapse:separate;overflow:hidden;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)';
 const headerSurface=studio?"":';background:transparent;border-radius:25px 25px 0 0;border-bottom:1px solid '+colors.line;
 const buttonSurface=studio?"":';border:1px solid #8c9caa;background-color:rgba(67,83,96,.85)';
 const buttonRadius=studio?"5px":"999px";
 const foot=studio?"No real payment, website publication or ownership transfer.":"No real payment or government filing.";
 const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escape(v.subject)+'</title></head><body style="margin:0;padding:0;background:'+colors.outer+';font-family:Arial,Helvetica,sans-serif;color:'+colors.ink+'"><div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">'+escape(v.message)+'</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="'+colors.outer+'"'+outerSurface+'><tr><td align="center" style="padding:22px 12px"><!--[if mso]><table role="presentation" width="580" cellpadding="0" cellspacing="0"><tr><td><![endif]--><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="'+colors.paper+'" style="width:100%;max-width:580px;background:'+colors.paper+';border:1px solid '+colors.line+paperSurface+'"><tr><td bgcolor="'+colors.header+'" style="padding:25px 26px 22px;background:'+colors.header+';color:#ffffff'+headerSurface+'"><div style="font:700 21px/27px Arial,Helvetica,sans-serif;letter-spacing:-.5px">'+brand+'</div><div style="font:11px/18px Arial,Helvetica,sans-serif;letter-spacing:1.7px;color:'+colors.brand+'">'+subtitle+'</div></td></tr><tr><td style="padding:29px 26px 16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="color:'+colors.secondary+';font-size:11px;line-height:18px;letter-spacing:1px;font-weight:bold">'+(admin?"STAFF UPDATE":"CUSTOMER UPDATE")+' &nbsp; / &nbsp; TEST ONLY</td></tr><tr><td style="padding:13px 0 13px"><h1 style="font:400 30px/37px Arial,Helvetica,sans-serif;letter-spacing:-.8px;margin:0;color:'+colors.ink+'">'+escape(v.title)+'</h1></td></tr><tr><td style="color:'+colors.secondary+';font-size:16px;line-height:25px;padding:0 0 22px">'+escape(v.message)+'</td></tr>'+detail+reference+'<tr><td style="padding:0 0 23px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="'+colors.button+'" style="border-radius:'+buttonRadius+';background:'+colors.button+';mso-padding-alt:13px 20px'+buttonSurface+'"><a href="'+escape(url)+'" style="display:inline-block;padding:13px 20px;color:'+colors.buttonInk+';text-decoration:none;font-size:15px;line-height:20px;font-weight:bold;border-radius:'+buttonRadius+'">'+escape(v.action)+'</a></td></tr></table></td></tr><tr><td style="border-top:1px solid '+colors.line+';padding:17px 0 8px;color:'+colors.secondary+';font-size:13px;line-height:20px">For your privacy, open your secure workspace to review details. Never send passwords or access codes by email.</td></tr></table></td></tr><tr><td style="border-top:1px solid '+colors.line+';padding:17px 26px 21px;font:12px/19px Arial,Helvetica,sans-serif;color:'+colors.footer+'"><strong>'+brand+'</strong> &nbsp; · &nbsp; Skinner One<br>Isolated development preview. '+foot+'</td></tr></table><!--[if mso]></td></tr></table><![endif]--></td></tr></table></body></html>';
 return {type:"TRANSACTIONAL",senderName:"Skinner One",emailSubject:"TEST — "+v.subject,emailHtmlContent:html,toRecipients:[{emailAddress:address}]};
}
export function buildFormationCorrespondence(kind:NoticeKind,address:string,detail=""){
 const [subject,title,message]=messages[kind],admin=kind.startsWith("ADMIN_");
 const path=admin?"/admin/login":kind==="DOCUMENT_READY"?"/documents":kind==="RECEIPT"||kind==="REGISTRATION_REMINDER"?"/":"/dashboard";
 const action=admin?"Open staff portal":kind==="DOCUMENT_READY"?"View documents":path==="/"?"View formation preview":"Open dashboard";
 return letter({family:"formation",audience:admin?"admin":"customer",subject,title,message,action,path,detail},address);
}
export function buildStudioCorrespondence(event:WebsiteEmailEvent,address:string){
 // Only internal destinations. A project identifier is not a bearer credential.
 const path=event.audience==="admin"?"/admin/website-studio":"/website-studio?project="+encodeURIComponent(event.projectId);
 return letter({family:"studio",audience:event.audience,...event.copy,path,reference:event.reference},address);
}

