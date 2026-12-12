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

test("returns the same fallback and logs safe error details when listings fail", async () => {
  const messages: string[] = [];
  const result = await loadHomeListings(
    async () => {
      throw Object.assign(
        new Error("postgresql://db-user:secret-password@db.example.test/app"),
        { code: "P1001" },
      );
    },
    (message) => messages.push(message),
  );

  assert.deepEqual(result, { listings: [], unavailable: true });
  assert.deepEqual(messages, [
    "Home page rental listing query failed (code P1001): database server is unreachable.",
  ]);
  assert.equal(messages.join(" ").includes("secret-password"), false);
  assert.equal(messages.join(" ").includes("db.example.test"), false);
});

test("uses a generic safe reason when an error has no recognized code", async () => {
  const messages: string[] = [];
  await loadHomeListings(
    async () => {
      throw new Error("contains-sensitive-error-details");
    },
    (message) => messages.push(message),
  );

  assert.deepEqual(messages, [
    "Home page rental listing query failed (code UNKNOWN): operation failed.",
  ]);
});
