import type { RentalListing, ScamFlag, VerificationReport, VerificationRequest } from "../types";

export interface StatsServiceDependencies {
  listRequests(): Promise<VerificationRequest[]>;
  listReports(): Promise<VerificationReport[]>;
  listPublishedFlags(): Promise<ScamFlag[]>;
  listRentalListings(): Promise<RentalListing[]>;
}

export async function getPublicStats(dependencies: StatsServiceDependencies) {
  const [requests, reports, flags, listings] = await Promise.all([
    dependencies.listRequests(),
    dependencies.listReports(),
    dependencies.listPublishedFlags(),
    dependencies.listRentalListings(),
  ]);
  return {
    verificationRequests: requests.length,
    greenReports: reports.filter((report) => report.verdict === "GREEN").length,
    redReports: reports.filter((report) => report.verdict === "RED").length,
    publishedScamFlags: flags.length,
    availableListings: listings.length,
  };
}
