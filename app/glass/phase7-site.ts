// Branch-scoped preview presentation. Existing production destinations are preserved.
export const isolatedPhase7=process.env.NEXT_PUBLIC_PHASE7_ISOLATED==="true";
export const publicWebsite=isolatedPhase7?"https://theskinnerenterpri.wixsite.com/website":"https://theskinnerenterpri.wixsite.com/form-flow";
