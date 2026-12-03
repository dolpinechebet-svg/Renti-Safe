import { NextResponse } from "next/server";
import {
  isSupabaseConfigured,
  listPublishedFlags,
  listRentalListings,
  listReports,
  listRequests,
} from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      verificationRequests: 0,
      greenReports: 0,
      redReports: 0,
      publishedScamFlags: 0,
      availableListings: 0,
    });
  }

  const [requests, reports, publishedFlags, listings] = await Promise.all([
    listRequests(),
    listReports(),
    listPublishedFlags(),
    listRentalListings(),
  ]);

  return NextResponse.json({
    verificationRequests: requests.length,
    greenReports: reports.filter((report) => report.verdict === "GREEN").length,
    redReports: reports.filter((report) => report.verdict === "RED").length,
    publishedScamFlags: publishedFlags.length,
    availableListings: listings.length,
  });
}
