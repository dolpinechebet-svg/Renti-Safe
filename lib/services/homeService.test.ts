import assert from "node:assert/strict";
import test from "node:test";
import type { RentalListing } from "../types";
import { loadHomeListings } from "./homeService";

test("keeps successfully loaded listings available to the home page", async () => {
  const listings: RentalListing[] = [{
    id: "listing-1",
    slug: "test-listing",
    title: "Test listing",
    description: "Test rental listing",
    town: "Nairobi",
    area: "Test area",
    campus: null,
    property_type: "apartment",
    bedrooms: 1,
    rent_amount: 1,
    deposit_amount: 0,
    amenities: [],
    contact_phone: "0700000000",
    status: "available",
    created_at: "2026-01-01T00:00:00.000Z",
  }];
  const result = await loadHomeListings(async () => listings);

  assert.deepEqual(result, { listings, unavailable: false });
});

test("returns an unavailable state and logs a safe message when listings fail", async () => {
  const messages: string[] = [];
  const result = await loadHomeListings(
    async () => {
      throw new Error("database URL should not be logged");
    },
    (message) => messages.push(message),
  );

  assert.deepEqual(result, { listings: [], unavailable: true });
  assert.deepEqual(messages, ["Home page rental listing query failed."]);
});
