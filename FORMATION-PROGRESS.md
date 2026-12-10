# Form Flow progress

Filing questionnaires: 153 combinations, 141 mapped, 67 verified, 74 mapped and gated, 12 unmapped.

Verified paths can accept intake for staff review. Gated paths accept selection and contact drafts.

| Jurisdiction | LLC | Corporation | Nonprofit |
| --- | --- | --- | --- |
| AL | Gated | Gated | Gated |
| AK | Gated | Gated | Gated |
| AZ | Verified | Gated | Gated |
| AR | Verified | Gated | Gated |
| CA | Verified | Verified | Verified |
| CO | Verified | Verified | Verified |
| CT | Gated | Gated | Gated |
| DE | Gated | Gated | Gated |
| FL | Gated | Gated | Gated |
| GA | Verified | Verified | Verified |
| HI | Verified | Verified | Verified |
| ID | Verified | Verified | Verified |
| IL | Verified | Gated | Verified |
| IN | Unmapped | Unmapped | Unmapped |
| IA | Gated | Gated | Gated |
| KS | Verified | Verified | Verified |
| KY | Verified | Verified | Verified |
| LA | Gated | Gated | Gated |
| ME | Gated | Gated | Gated |
| MD | Verified | Verified | Verified |
| MA | Gated | Gated | Gated |
| MI | Gated | Gated | Gated |
| MN | Verified | Verified | Verified |
| MS | Unmapped | Unmapped | Unmapped |
| MO | Gated | Gated | Gated |
| MT | Gated | Gated | Gated |
| NE | Gated | Gated | Gated |
| NV | Gated | Gated | Gated |
| NH | Gated | Gated | Gated |
| NJ | Unmapped | Unmapped | Unmapped |
| NM | Gated | Gated | Gated |
| NY | Verified | Gated | Gated |
| NC | Gated | Gated | Gated |
| ND | Gated | Gated | Verified |
| OH | Verified | Gated | Verified |
| OK | Verified | Gated | Verified |
| OR | Verified | Verified | Verified |
| PA | Unmapped | Unmapped | Unmapped |
| RI | Verified | Verified | Verified |
| SC | Verified | Gated | Gated |
| SD | Verified | Verified | Verified |
| TN | Verified | Verified | Verified |
| TX | Verified | Verified | Verified |
| UT | Gated | Gated | Gated |
| VT | Gated | Gated | Gated |
| VA | Verified | Verified | Verified |
| WA | Verified | Verified | Gated |
| WV | Gated | Gated | Gated |
| WI | Verified | Verified | Verified |
| WY | Verified | Verified | Verified |
| PR | Verified | Verified | Verified |

Fee register: 140/150 verified. Outstanding records: AZ/LLC, AZ/Corporation, AZ/Nonprofit, DE/Corporation, IL/Corporation, LA/Corporation, LA/Nonprofit, NY/LLC, PA/Corporation, PA/Nonprofit.
Fee configurations outside the current register: PR/LLC, PR/Corporation, PR/Nonprofit.

Backend: member-owned draft, revision checks, source-aware submission validation, linked identifiers, unique receipt and staff filing record implemented. Local tests used mocked Wix identity and storage. An isolated Wix test row confirmed conditional updates, stale-write rejection and cleanup. Authenticated end-to-end preview testing still needs an isolated Wix member and matching preview credentials.

Regenerate with `npm run test:intake -- --write-manifest`. Run `npm run test:intake -- --require-all` to check the full verification gate.
