import { NextResponse } from "next/server";
import { ReportServiceError } from "@/lib/services/reportService";

export function errorResponse(code: string, message: string, status: number) {
  return NextResponse.json({ error: { code, message } }, { status });
}

export function reportErrorResponse(error: unknown) {
  if (error instanceof ReportServiceError) {
    const status = error.code === "NOT_FOUND" ? 404
      : error.code === "FORBIDDEN" ? 403
        : error.code === "CONFLICT" ? 409
          : error.code === "INVALID_EVIDENCE" ? 400 : 500;
    return errorResponse(error.code, error.message, status);
  }
  console.error("Report submission failed:", error);
  return errorResponse("INTERNAL_ERROR", "Could not submit report.", 500);
}
