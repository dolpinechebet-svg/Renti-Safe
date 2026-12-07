import type { VerificationReport, VerificationRequest } from "../types";
import { createPendingFlag, type FlagServiceDependencies } from "./flagService";
import { calculateVerdict } from "./verdictService";

export interface ReportSubmission {
  request_id: string;
  house_exists: "yes" | "no";
  is_vacant: "yes" | "no";
  caretaker_id_match: "yes" | "no";
  kplc_match: "yes" | "no";
  water_bill_match: "yes" | "no";
  duplicate_listing: "yes" | "no";
  notes: string;
  video_url?: string;
  photo_urls: string[];
}

export interface ReportServiceDependencies extends FlagServiceDependencies {
  getRequestById(id: string): Promise<VerificationRequest | null>;
  getReport(requestId: string): Promise<VerificationReport | null>;
  saveReport(report: Omit<VerificationReport, "id" | "created_at">): Promise<VerificationReport>;
  logNotification(requestId: string, message: string): Promise<void>;
  verifyEvidence(agentId: string, keys: string[]): Promise<boolean>;
}

export class ReportServiceError extends Error {
  constructor(
    message: string,
    readonly code: "FORBIDDEN" | "NOT_FOUND" | "CONFLICT" | "INVALID_EVIDENCE" | "INTERNAL_ERROR",
  ) {
    super(message);
    this.name = "ReportServiceError";
  }
}

function isDuplicateReport(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  if ("code" in error && error.code === "P2002") return true;
  return error instanceof Error && (
    error.message.includes("23505")
    || error.message.includes("verification_reports_request_id_key")
  );
}

export async function submitReport(
  input: ReportSubmission,
  agentId: string,
  dependencies: ReportServiceDependencies,
): Promise<VerificationReport> {
  const request = await dependencies.getRequestById(input.request_id);
  if (!request || request.payment_status !== "paid") {
    throw new ReportServiceError("Paid job not found.", "NOT_FOUND");
  }
  if (request.assigned_agent_id !== agentId) {
    throw new ReportServiceError("This job is not assigned to your agent account.", "FORBIDDEN");
  }
  if (await dependencies.getReport(request.id)) {
    throw new ReportServiceError("A report has already been submitted for this request.", "CONFLICT");
  }

  const keys = [...input.photo_urls, ...(input.video_url ? [input.video_url] : [])];
  if (!keys.every((key) => key.startsWith(`${agentId}/`)) || !(await dependencies.verifyEvidence(agentId, keys))) {
    throw new ReportServiceError("Uploaded evidence could not be verified.", "INVALID_EVIDENCE");
  }

  const checks = {
    houseExists: input.house_exists === "yes",
    caretakerIdMatch: input.caretaker_id_match === "yes",
    kplcMatch: input.kplc_match === "yes",
    duplicateListing: input.duplicate_listing === "yes",
  };
  const result = calculateVerdict(checks);
  let report: VerificationReport;
  try {
    report = await dependencies.saveReport({
      request_id: request.id,
      house_exists: input.house_exists === "yes",
      is_vacant: input.is_vacant === "yes",
      caretaker_id_match: input.caretaker_id_match === "yes",
      kplc_match: input.kplc_match === "yes",
      water_bill_match: input.water_bill_match === "yes",
      duplicate_listing: input.duplicate_listing === "yes",
      notes: input.notes,
      video_url: input.video_url || null,
      photo_urls: input.photo_urls,
      verdict: result.verdict,
      risk_score: result.riskScore,
    });
  } catch (error) {
    if (isDuplicateReport(error)) {
      throw new ReportServiceError("A report has already been submitted for this request.", "CONFLICT");
    }
    throw error;
  }

  if (report.verdict === "RED") {
    await createPendingFlag({
      landlord_phone: request.landlord_phone,
      reason: `Agent report for verification ${request.id} needs admin review. ${input.notes}`.slice(0, 600),
      linked_request_id: request.id,
      evidence_urls: input.photo_urls,
    }, dependencies);
  }
  await dependencies.logNotification(request.id, `Inspection report ready for ${request.town}. Verdict: ${report.verdict}.`);
  return report;
}
