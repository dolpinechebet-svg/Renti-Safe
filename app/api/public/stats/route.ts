import { NextResponse } from "next/server";
import { listPublishedFlags, listRentalListings, listReports, listRequests } from "@/lib/db";
import { getPublicStats } from "@/lib/services/statsService";
import { errorResponse } from "@/lib/api-response";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const stats = await getPublicStats({ listRequests, listReports, listPublishedFlags, listRentalListings });
    return NextResponse.json(stats);
  } catch (error) {
    console.error("Could not load public stats:", error);
    return errorResponse("INTERNAL_ERROR", "Could not load public stats.", 500);
  }
}
