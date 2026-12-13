# Form Flow progress

Filing questionnaires: 153 combinations, 153 mapped, 121 verified, 32 mapped and gated, 0 unmapped.

Verified paths can accept intake for staff review. Gated paths accept selection and contact drafts.

| Jurisdiction | LLC | Corporation | Nonprofit |
| --- | --- | --- | --- |
| AL | Verified | Verified | Verified |
| AK | Verified | Verified | Verified |
| AZ | Verified | Gated | Gated |
| AR | Verified | Verified | Verified |
| CA | Verified | Verified | Verified |
| CO | Verified | Verified | Verified |
| CT | Verified | Verified | Verified |
| DE | Verified | Verified | Verified |
| FL | Verified | Verified | Verified |
| GA | Verified | Verified | Verified |
| HI | Verified | Verified | Verified |
| ID | Verified | Verified | Verified |
| IL | Verified | Verified | Verified |
| IN | Gated | Gated | Gated |
| IA | Verified | Verified | Verified |
| KS | Verified | Verified | Verified |
| KY | Verified | Verified | Verified |
| LA | Gated | Verified | Verified |
| ME | Verified | Verified | Verified |
| MD | Verified | Verified | Verified |
| MA | Verified | Verified | Verified |
| MI | Verified | Verified | Verified |
| MN | Verified | Verified | Verified |
| MS | Gated | Gated | Gated |
| MO | Verified | Verified | Verified |
| MT | Gated | Gated | Gated |
| NE | Verified | Verified | Verified |
| NV | Gated | Gated | Gated |
| NH | Gated | Gated | Gated |
| NJ | Verified | Verified | Verified |
| NM | Gated | Gated | Gated |
| NY | Verified | Verified | Verified |
| NC | Verified | Verified | Verified |
| ND | Gated | Gated | Verified |
| OH | Verified | Verified | Verified |
| OK | Verified | Gated | Verified |
| OR | Verified | Verified | Verified |
| PA | Verified | Verified | Verified |
| RI | Verified | Verified | Verified |
| SC | Verified | Gated | Gated |
| SD | Verified | Verified | Verified |
| TN | Verified | Verified | Verified |
| TX | Verified | Verified | Verified |
| UT | Gated | Gated | Gated |
| VT | Gated | Gated | Gated |
| VA | Verified | Verified | Verified |
| WA | Verified | Verified | Verified |
| WV | Verified | Verified | Verified |
| WI | Verified | Verified | Verified |
| WY | Verified | Verified | Verified |
| PR | Verified | Verified | Verified |

Fee register: 142/153 verified. Outstanding records: AZ/LLC, AZ/Corporation, AZ/Nonprofit, DE/Corporation, LA/Nonprofit, NY/LLC, PA/Corporation, PA/Nonprofit, PR/LLC, PR/Corporation, PR/Nonprofit.
All 11 outstanding fee records now support itemized provisional estimates after order-specific inputs; none has been promoted to verified. Eight variable rules are confirmed; three Puerto Rico additional registry-charge rules still require official confirmation.


Backend: member-owned draft, revision checks, source-aware submission validation, linked identifiers, unique receipt and staff filing record implemented. Local tests used mocked Wix identity and storage. An isolated Wix test row confirmed conditional updates, stale-write rejection and cleanup. Authenticated end-to-end preview testing still needs an isolated Wix member and matching preview credentials.

Regenerate with `npm run test:intake -- --write-manifest`. Run `npm run test:intake -- --require-all` to check the full verification gate.
