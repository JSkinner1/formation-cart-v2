// Package access policy. Only server-verified purchase evidence may populate verifiedPackage.
export type ResourceTier="preview"|"starter"|"pro"|"creator";
export type ResourceEntitlement={paidAccessEnabled:boolean;verifiedPackage:unknown};
const tierRank={preview:0,starter:1,pro:2,creator:3} as const;
const packageRank={"Starter":1,"Pro":2,"Creator & Influencer":3} as const;
export function canAccessResource(tier:ResourceTier,entitlement:ResourceEntitlement):boolean{
 if(tier==="preview")return true;
 if(!entitlement.paidAccessEnabled||typeof entitlement.verifiedPackage!=="string"||!Object.prototype.hasOwnProperty.call(packageRank,entitlement.verifiedPackage)||!Object.prototype.hasOwnProperty.call(tierRank,tier))return false;
 return packageRank[entitlement.verifiedPackage as keyof typeof packageRank]>=tierRank[tier];
}
// No production paid entitlement resolver is provisioned. A selected or simulated package is not proof of purchase.
export function lockedResourceEntitlement():ResourceEntitlement{return {paidAccessEnabled:false,verifiedPackage:null};}
