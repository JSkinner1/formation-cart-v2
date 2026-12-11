import "server-only";

export type StaffRole = "owner" | "administrator" | "filing-specialist" | "customer-support";

export function staffAccess(memberId: string) {
  const administratorIds = (process.env.FORM_FLOW_FILING_ADMIN_MEMBER_IDS ?? "")
    .split(",").map(id => id.trim()).filter(Boolean);
  // Only the existing administrator configuration grants access.
  const role: StaffRole | null = administratorIds.includes(memberId) ? "administrator" : null;
  return { role, staffConfigured: administratorIds.length > 0 };
}
