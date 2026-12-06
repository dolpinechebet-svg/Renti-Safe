import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { findPendingFlagByPhone, getRequestById, getReport, getAdminDb, isSupabaseConfigured, logNotification, savePendingFlag, saveReport } from "@/lib/db";
import { errorResponse, reportErrorResponse } from "@/lib/api-response";
import { submitReport } from "@/lib/services/reportService";
import { reportSchema } from "@/lib/validation";

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) return errorResponse("SERVICE_UNAVAILABLE", "Supabase is not configured. Reports cannot be submitted.", 503);
  const session = await getSession();
  const body = await request.json().catch(() => null);
  const parsed = reportSchema.safeParse(body);
  if (!parsed.success) return errorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message || "Check all required report fields.", 400);
  if (!session || session.role !== "agent") {
    return errorResponse("FORBIDDEN", "This job is outside your assigned town.", 403);
  }

  const mediaClient = getAdminDb();
  if (!mediaClient) return errorResponse("SERVICE_UNAVAILABLE", "Supabase media storage is not configured.", 503);
  try {
    const report = await submitReport(parsed.data, session.userId, {
      getRequestById,
      getReport,
      saveReport,
      findPendingFlagByPhone,
      savePendingFlag,
      logNotification: (requestId, message) => logNotification(requestId, message),
      verifyEvidence: async (_agentId, keys) => {
        for (const key of keys) {
          const folder = key.substring(0, key.lastIndexOf("/"));
          const fileName = key.substring(key.lastIndexOf("/") + 1);
          const { data, error } = await mediaClient.storage.from("verification-media").list(folder, { search: fileName });
          if (error || !data?.some((item) => item.name === fileName)) return false;
        }
        return true;
      },
    });
    return NextResponse.json({ ok: true, verdict: report.verdict });
  } catch (error) {
    return reportErrorResponse(error);
  }
}
