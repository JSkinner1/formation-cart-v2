import "server-only";
import { asRecord, patchIntake, readIntakeAnswers, type IntakeItem } from "@/lib/formation-cms";
import { staffAccess } from "@/lib/staff-access";

type AlertStatus = "TEST_ONLY" | "PENDING" | "SENDING" | "ACCEPTED_BY_WIX" | "REVIEW_REQUIRED";
type SubmissionAlert = { eventId: string; kind: "APPLICATION_SUBMITTED"; status: AlertStatus; createdAt: string; updatedAt: string; reason?: string };
const statuses: AlertStatus[] = ["TEST_ONLY", "PENDING", "SENDING", "ACCEPTED_BY_WIX", "REVIEW_REQUIRED"];

export function newSubmissionAlert(item: IntakeItem, confirmation: string, timestamp: string): SubmissionAlert {
  const test = process.env.VERCEL_ENV !== "production" ||
    staffAccess(String(item.data.memberId)).role === "administrator" ||
    Boolean(readIntakeAnswers(item).checkoutSimulation);
  return { eventId: confirmation, kind: "APPLICATION_SUBMITTED", status: test ? "TEST_ONLY" : "PENDING", createdAt: timestamp, updatedAt: timestamp };
}

export function submissionAlert(item: IntakeItem): SubmissionAlert | null {
  const a = asRecord(readIntakeAnswers(item).administratorSubmissionAlert);
  if (!a || a.kind !== "APPLICATION_SUBMITTED" || a.eventId !== item.data.submissionConfirmationId ||
      typeof a.createdAt !== "string" || typeof a.updatedAt !== "string" || !statuses.includes(a.status as AlertStatus)) return null;
  return a as SubmissionAlert;
}

function endpoint(): string | null {
  if (process.env.VERCEL_ENV !== "production" || process.env.FORM_FLOW_ADMIN_EMAILS_ENABLED !== "true") return null;
  try {
    const url = new URL(process.env.FORM_FLOW_ADMIN_APPLICATION_WEBHOOK ?? "");
    const parts = url.pathname.split("/");
    if (url.origin !== "https://manage.wix.com" || url.username || url.password || url.search || url.hash ||
        parts.length !== 6 || parts[1] !== "_api" || parts[2] !== "webhook-trigger" || parts[3] !== "report" ||
        parts[4] !== process.env.WIX_SITE_ID || !/^[a-f0-9-]{36}$/i.test(parts[5])) return null;
    return url.toString();
  } catch { return null; }
}

async function changeAlert(item: IntakeItem, alert: SubmissionAlert, status: AlertStatus, reason?: string) {
  const next: SubmissionAlert = { ...alert, status, updatedAt: new Date().toISOString(), ...(reason ? { reason } : {}) };
  return patchIntake(item, { memberId: item.data.memberId, intakeStatus: "SUBMITTED" }, {
    intakeAnswers: JSON.stringify({ ...readIntakeAnswers(item), administratorSubmissionAlert: next })
  });
}

/**
 * The same conditional CMS write that commits submission creates the event.
 * Only a PENDING live event can be reserved and sent, and only one concurrent
 * reservation wins. An uncertain delivery is never retried automatically.
 * A Wix HTTP success means accepted, not proven delivered to an inbox.
 */
export async function dispatchSubmissionAlert(item: IntakeItem): Promise<void> {
  const url = endpoint();
  if (!url || item.data.intakeStatus !== "SUBMITTED" || item.data.reviewConfirmed !== true ||
      item.data.createdBy !== "form-flow-server" || staffAccess(String(item.data.memberId)).role === "administrator" ||
      readIntakeAnswers(item).checkoutSimulation) return;
  const alert = submissionAlert(item);
  if (!alert || alert.status !== "PENDING") return;
  let reserved: IntakeItem;
  try { reserved = await changeAlert(item, alert, "SENDING"); }
  catch { return; } // Reservation not proven; do not send.
  let accepted = false;
  try {
    const response = await fetch(url, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventId: alert.eventId, event: alert.kind }),
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(4000)
    });
    accepted = response.ok;
  } catch { /* Unknown external outcome. Never blindly retry. */ }
  try {
    await changeAlert(reserved, alert, accepted ? "ACCEPTED_BY_WIX" : "REVIEW_REQUIRED",
      accepted ? undefined : "Wix acknowledgement could not be confirmed. Check automation history before resending.");
  } catch { /* SENDING is a durable reconciliation flag. */ }
}
