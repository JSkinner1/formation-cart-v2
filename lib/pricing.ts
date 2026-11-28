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
export const PACKAGE_NAMES = ["Starter", "Pro", "Elite"] as const;

export type EntityType = typeof ENTITY_TYPES[number];
export type PackageName = typeof PACKAGE_NAMES[number];
export type PriceEntry = { packagePrice: string; filingFee: string };
export type PricingMatrix = Record<string, Record<string, Record<string, PriceEntry>>>;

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
  return typeof value === "string" && /^\d+(?:\.\d{1,2})?$/.test(value) && Number.isFinite(Number(value));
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
        const validPackages: Record<string, PriceEntry> = {};
        for (const [packageName, amount] of Object.entries(packages)) {
          if (!isPackageName(packageName) || !amount || typeof amount !== "object" || Array.isArray(amount)) continue;
          const entry = amount as Record<string, unknown>;
          if (validAmount(entry.packagePrice) && validAmount(entry.filingFee)) {
            validPackages[packageName] = { packagePrice: entry.packagePrice, filingFee: entry.filingFee };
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
