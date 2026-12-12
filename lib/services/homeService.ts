import type { RentalListing } from "../types";

export interface HomeListingResult {
  listings: RentalListing[];
  unavailable: boolean;
}

export async function loadHomeListings(
  fetchListings: () => Promise<RentalListing[]>,
  logError: (message: string) => void = console.error,
): Promise<HomeListingResult> {
  try {
    return { listings: await fetchListings(), unavailable: false };
  } catch {
    logError("Home page rental listing query failed.");
    return { listings: [], unavailable: true };
  }
}
