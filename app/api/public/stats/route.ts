import { NextResponse } from "next/server";
import { isDatabaseConfigured, listPublishedFlags, listRentalListings, listReports, listRequests } from "@/lib/db";
import { getPublicStats } from "@/lib/services/statsService";
import { errorResponse } from "@/lib/api-response";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return errorResponse("SERVICE_UNAVAILABLE", "PostgreSQL is not configured.", 503);
  }
  try {
    const stats = await getPublicStats({ listRequests, listReports, listPublishedFlags, listRentalListings });
    return NextResponse.json(stats);
  } catch (error) {
    console.error("Could not load public stats:", error);
    return errorResponse("INTERNAL_ERROR", "Could not load public stats.", 500);
  }
}
