import assert from "node:assert/strict";
import test from "node:test";
import type { VerificationReport, VerificationRequest } from "../types";
import { submitReport, ReportServiceError, type ReportServiceDependencies, type ReportSubmission } from "./reportService";

const request: VerificationRequest = {
  id: "request-1",
  tracking_token: "tracking-token",
  tenant_phone: "0712345678",
  landlord_phone: "0722345678",
  listing_link: null,
  location_text: "Nairobi",
  town: "Nairobi",
  package_type: "in_town",
  fee_amount: 500,
  payment_status: "paid",
  status: "in_progress",
  assigned_agent_id: "agent-1",
  created_at: "2026-01-01T00:00:00.000Z",
};

const submission: ReportSubmission = {
  request_id: request.id,
  house_exists: "yes",
  is_vacant: "no",
  caretaker_id_match: "yes",
  kplc_match: "yes",
  water_bill_match: "no",
  duplicate_listing: "no",
  notes: "The utility account needs follow-up.",
  photo_urls: ["agent-1/photo.jpg"],
};

function dependencies(overrides: Partial<ReportServiceDependencies> = {}) {
  const report: VerificationReport = {
    id: "report-1",
    request_id: request.id,
    house_exists: true,
    is_vacant: false,
    caretaker_id_match: true,
    kplc_match: true,
    water_bill_match: false,
    duplicate_listing: false,
    notes: submission.notes,
    video_url: null,
    photo_urls: submission.photo_urls,
    verdict: "GREEN",
    risk_score: 0,
    created_at: "2026-01-01T00:00:00.000Z",
  };
  const defaults: ReportServiceDependencies = {
    getRequestById: async () => request,
    getReport: async () => null,
    saveReport: async (value) => ({ ...report, ...value }),
    findPendingFlagByPhone: async () => null,
    savePendingFlag: async () => null,
    logNotification: async () => {},
    verifyEvidence: async () => true,
  };
  return { ...defaults, ...overrides };
}

test("only the assigned agent may submit a report", async () => {
  await assert.rejects(
    submitReport(submission, "other-agent", dependencies()),
    (error: unknown) => error instanceof ReportServiceError && error.code === "FORBIDDEN",
  );
});

test("rejects a second report for the same request", async () => {
  await assert.rejects(
    submitReport(submission, "agent-1", dependencies({ getReport: async () => ({ id: "existing" } as VerificationReport) })),
    (error: unknown) => error instanceof ReportServiceError && error.code === "CONFLICT",
  );
});

test("vacancy and water checks do not change the stated verdict rules", async () => {
  const report = await submitReport(submission, "agent-1", dependencies());
  assert.equal(report.verdict, "GREEN");
  assert.equal(report.risk_score, 0);
});

test("a RED report creates a pending flag for the landlord phone", async () => {
  let createdFlag = false;
  const report = await submitReport({ ...submission, house_exists: "no" }, "agent-1", dependencies({
    saveReport: async (value) => ({
      ...({} as VerificationReport),
      ...value,
      id: "report-red",
      created_at: "2026-01-01T00:00:00.000Z",
    }),
    savePendingFlag: async (values) => {
      createdFlag = values.landlord_phone === request.landlord_phone;
      return {
        id: "flag-1",
        ...values,
        status: "pending_review",
        flagged_at: "2026-01-01T00:00:00.000Z",
      };
    },
  }));
  assert.equal(report.verdict, "RED");
  assert.equal(report.risk_score, 25);
  assert.equal(createdFlag, true);
});
