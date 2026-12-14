export const followUpCategories={
 QUESTIONNAIRE:{label:"Application clarification",instructions:"Review your submitted questionnaire. Let the team know whether you are ready to clarify the requested information or need guidance."},
 ADDRESS:{label:"Address or jurisdiction verification",instructions:"Check the relevant business or registered-agent address. Do not send private address details through this response panel."},
 SIGNATURE:{label:"Signature or authorization",instructions:"An actual signature or authorization is needed. Confirm when you are ready for the separate secure process."},
 SUPPLEMENTAL_DOCUMENT:{label:"Supplemental document",instructions:"The team needs an additional filing document. Confirm whether you are ready to provide it securely. Do not upload or paste restricted information here."},
 FEE_RECONCILIATION:{label:"Formation fee clarification",instructions:"The team must reconcile applicable filing requirements or charges. This request does not authorize a new payment or change your saved quote."},
 OTHER:{label:"Other formation requirement",instructions:"Let the team know whether you are ready to provide clarification or need assistance."}
} as const;
export const followUpResponses={READY:"I am ready to provide the requested information",GUIDANCE:"I need help understanding the request",SECURE_CONTACT:"Please arrange a secure way to provide the information"} as const;
export type FollowUpCategory=keyof typeof followUpCategories;
export type FollowUpResponse=keyof typeof followUpResponses;
export type FollowUpView={id:string;category:FollowUpCategory;instructions:string;status:"OPEN"|"RESPONDED"|"RESOLVED";createdAt:string;response?:FollowUpResponse;respondedAt?:string;resolvedAt?:string};
export type FollowUpSnapshot={revision:string;reviewStatus:string;formationStatus:string;followUp:FollowUpView|null};
