import type { RentalListing } from "../types";
import { formatSafeServiceError } from "./errorLogging";

export interface HomeListingResult {
  listings: RentalListing[];
  unavailable: boolean;
}

export async function loadHomeListings(
  fetchListings: () => Promise<RentalListing[]>,
  logError: (message: string) => void = (message) => console.error(message),
): Promise<HomeListingResult> {
  try {
    return { listings: await fetchListings(), unavailable: false };
  } catch (error) {
    logError(formatSafeServiceError("Home page rental listing query", error));
    return { listings: [], unavailable: true };
  }
}
