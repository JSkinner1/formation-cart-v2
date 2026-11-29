export const STATES = [
  ["AL", "Alabama"], ["AK", "Alaska"], ["AZ", "Arizona"], ["AR", "Arkansas"], ["CA", "California"],
  ["CO", "Colorado"], ["CT", "Connecticut"], ["DE", "Delaware"], ["FL", "Florida"], ["GA", "Georgia"],
  ["HI", "Hawaii"], ["ID", "Idaho"], ["IL", "Illinois"], ["IN", "Indiana"], ["IA", "Iowa"],
  ["KS", "Kansas"], ["KY", "Kentucky"], ["LA", "Louisiana"], ["ME", "Maine"], ["MD", "Maryland"],
  ["MA", "Massachusetts"], ["MI", "Michigan"], ["MN", "Minnesota"], ["MS", "Mississippi"], ["MO", "Missouri"],
  ["MT", "Montana"], ["NE", "Nebraska"], ["NV", "Nevada"], ["NH", "New Hampshire"], ["NJ", "New Jersey"],
  ["NM", "New Mexico"], ["NY", "New York"], ["NC", "North Carolina"], ["ND", "North Dakota"], ["OH", "Ohio"],
  ["OK", "Oklahoma"], ["OR", "Oregon"], ["PA", "Pennsylvania"], ["RI", "Rhode Island"], ["SC", "South Carolina"],
  ["SD", "South Dakota"], ["TN", "Tennessee"], ["TX", "Texas"], ["UT", "Utah"], ["VT", "Vermont"],
  ["VA", "Virginia"], ["WA", "Washington"], ["WV", "West Virginia"], ["WI", "Wisconsin"], ["WY", "Wyoming"],
  ["PR", "Puerto Rico"],
] as const;

export const ENTITY_TYPES = ["LLC", "Corporation", "Nonprofit"] as const;
export const PACKAGE_NAMES = ["Starter", "Pro", "Creator & Influencer"] as const;

export type EntityType = typeof ENTITY_TYPES[number];
export type PackageName = typeof PACKAGE_NAMES[number];

export const PACKAGE_DETAILS: Record<PackageName, {
  price: string;
  tagline: string;
  resourceTier: "starter" | "pro" | "creator";
  supportTier: "standard" | "priority" | "premium";
  supportDescription: string;
}> = {
  Starter: {
    price: "149",
    tagline: "Get your business started.",
    resourceTier: "starter",
    supportTier: "standard",
    supportDescription: "Standard support",
  },
  Pro: {
    price: "299",
    tagline: "Everything you need to build and manage your business.",
    resourceTier: "pro",
    supportTier: "priority",
    supportDescription: "Priority support",
  },
  "Creator & Influencer": {
    price: "399",
    tagline: "Build a business around your creativity.",
    resourceTier: "creator",
    supportTier: "premium",
    supportDescription: "Premium support",
  },
};

export type FeeEntry = {
  filingFee: string;
  includedFilingCoverage: string;
  sourceUrl: string;
  verifiedOn: string;
  status: "verified";
};
export type PricingMatrix = Record<string, Record<string, Record<string, FeeEntry>>>;

export function isStateCode(value: string): boolean {
  return STATES.some(([code]) => code === value);
}
export function isEntityType(value: string): value is EntityType {
  return (ENTITY_TYPES as readonly string[]).includes(value);
}
export function isPackageName(value: string): value is PackageName {
  return (PACKAGE_NAMES as readonly string[]).includes(value);
}

function validAmount(value: unknown): value is string {
  return typeof value === "string" && /^\\d+(?:\\.\\d{1,2})?$/.test(value) && Number.isFinite(Number(value));
}
function validDate(value: unknown): value is string {
  return typeof value === "string" && /^\\d{4}-\\d{2}-\\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
}

export function getPricingConfiguration(): { configured: boolean; pricing: PricingMatrix | null } {
  const raw = process.env.FORMATION_PRICING_JSON?.trim();
  if (!raw) return { configured: false, pricing: null };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return { configured: false, pricing: null };
    const matrix: PricingMatrix = {};
    for (const [state, entities] of Object.entries(parsed)) {
      if (!isStateCode(state) || !entities || typeof entities !== "object" || Array.isArray(entities)) continue;
      const validEntities: PricingMatrix[string] = {};
      for (const [entity, packages] of Object.entries(entities)) {
        if (!isEntityType(entity) || !packages || typeof packages !== "object" || Array.isArray(packages)) continue;
        const validPackages: Record<string, FeeEntry> = {};
        for (const [packageName, rawEntry] of Object.entries(packages)) {
          if (!isPackageName(packageName) || !rawEntry || typeof rawEntry !== "object" || Array.isArray(rawEntry)) continue;
          const entry = rawEntry as Record<string, unknown>;
          if (
            validAmount(entry.filingFee) &&
            validAmount(entry.includedFilingCoverage) &&
            typeof entry.sourceUrl === "string" &&
            /^https:\\/\\//.test(entry.sourceUrl) &&
            validDate(entry.verifiedOn) &&
            entry.status === "verified" &&
            Number(entry.includedFilingCoverage) <= Number(entry.filingFee)
          ) {
            validPackages[packageName] = {
              filingFee: entry.filingFee,
              includedFilingCoverage: entry.includedFilingCoverage,
              sourceUrl: entry.sourceUrl,
              verifiedOn: entry.verifiedOn,
              status: "verified",
            };
          }
        }
        if (Object.keys(validPackages).length) validEntities[entity] = validPackages;
      }
      if (Object.keys(validEntities).length) matrix[state] = validEntities;
    }
    return Object.keys(matrix).length ? { configured: true, pricing: matrix } : { configured: false, pricing: null };
  } catch {
    return { configured: false, pricing: null };
  }
}

export function getQuote(stateCode: string, entityType: EntityType, packageName: PackageName, pricing: PricingMatrix) {
  const fee = pricing[stateCode]?.[entityType]?.[packageName];
  if (!fee || fee.status !== "verified") return null;
  const packagePrice = Number(PACKAGE_DETAILS[packageName].price);
  const governmentFee = Number(fee.filingFee);
  const includedCoverage = Number(fee.includedFilingCoverage);
  const remainingGovernmentFee = Math.max(0, governmentFee - includedCoverage);
  return {
    packagePrice: packagePrice.toFixed(2),
    governmentFee: governmentFee.toFixed(2),
    includedCoverage: includedCoverage.toFixed(2),
    remainingGovernmentFee: remainingGovernmentFee.toFixed(2),
    total: (packagePrice + remainingGovernmentFee).toFixed(2),
    feeSource: fee.sourceUrl,
    verifiedOn: fee.verifiedOn,
  };
}
