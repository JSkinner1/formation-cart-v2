# Form Flow notification audit — December 13, 2026 (Pacific)
Read-only Wix query: 84 automation records, all results returned. Eight named Form Flow automations, all eight have saved nonempty MJML composer content. Configuration.status is the activation field. No activation, content change, test or live email send performed.

| Workflow | Activation | Saved subject | Verification needed |
|---|---|---|---|
| Administrator paid order alert | INACTIVE | New customer — formation package purchased | Custom verified order integration; native Wix order trigger alone does not prove custom checkout connection |
| Customer document available | INACTIVE | Your business document is ready | Private document publication / verified recipient / premium portfolio ready policy |
| Account registration confirmation | ACTIVE | Congratulations! Your business journey starts here | Confirm actual receipt and correct verified registration path |
| Complete your registration reminder | INACTIVE | Your next step: create your Form Flow account | Confirm paid-order eligibility, 24h condition, suppression after registration |
| TEST ONLY administrator registration alert | INACTIVE | TEST — New customer registration | Isolated test recipient only; not a live production template |
| TEST ONLY customer receipt | INACTIVE | TEST — Your Form Flow order receipt | Isolated test recipient only; not a production payment receipt |
| Finish your application reminder | INACTIVE | A friendly reminder to complete your business application | Confirm 48h condition, suppression after submission |
| Administrator application ready alert | INACTIVE | Action required — new formation application | Verify committed submission event, idempotency and approved admin recipient |

The above is configuration evidence, not actual delivery evidence. The production paid-order and customer receipt flows require verified payment/provider reconciliation. Do not activate real payment. Existing test fixtures exercise simulated event history; live webhook acknowledgement means ACCEPTED_BY_WIX, not delivered. Do not resend ambiguous events automatically.

## Verification procedure
For each required event, record exact application/test order and event correlation IDs (private evidence only), test recipient (never expose in public report), dispatch time, Wix automation run result, inbox receipt time, matching subject, secure account link, no sensitive data, duplicate-retry suppression and actual disposition. Mark SENT/DELIVERED only from real provider evidence or received email; mark TEST_ONLY separately. Obtain approved synthetic recipient and isolate the test action from public customer activity before sending. Do not activate seven inactive automations merely to make a test pass. Existing site agent owns live Wix integration; review with that agent before any changes.
